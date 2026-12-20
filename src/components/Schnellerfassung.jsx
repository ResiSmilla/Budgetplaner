import { useEffect, useState } from 'react'
import { kategorienLaden } from '../lib/kategorien'
import { ruecklagenLaden } from '../lib/ruecklagen'
import { buchungErstellen, zuletztGenutzteKategorieIds } from '../lib/buchungen'
import { warteschlangeGroesse, warteschlangeHinzufuegen } from '../lib/offlineWarteschlange'
import { auswahlLaden, auswahlSpeichern } from '../lib/auswahlCache'
import { heuteAlsIso } from '../logik/format'

// Ein fehlgeschlagener Buchungsversuch gilt nur dann als "kein Netz" (und
// landet in der Offline-Warteschlange), wenn er wie ein echter
// Verbindungsfehler aussieht — ein Browser-Fetch wirft bei fehlendem Netz
// typischerweise einen TypeError. Eine echte Anwendungsmeldung von Supabase
// (z. B. eine falsche Eingabe) soll dagegen ganz normal als Fehler angezeigt
// werden, statt still in der Warteschlange zu verschwinden.
function istVerbindungsFehler(fehler) {
  return (
    typeof navigator !== 'undefined' && !navigator.onLine
      ? true
      : fehler instanceof TypeError || /fetch|network/i.test(fehler?.message ?? '')
  )
}

// Sichtbar: Betrag, Kategorie-Dropdown, Stichwörter. Hinter "mehr" versteckt:
// Datum und Notiz — damit bleibt die Erfassung im Alltag schnell, die
// Zusatzfelder sind aber jederzeit einen Klick entfernt. Das Dropdown ersetzt
// seit Ausbaustufe 3 die Kategorie-Chips aus Abschnitt 7 (platzsparender bei
// vielen Kategorien, auf Wunsch der Nutzerin). Seit Ausbaustufe 4 steht im
// selben Dropdown auch jeder Rücklagentopf zur Wahl (Abschnitt 5: "In der
// Erfassungsmaske ist ein Topf genauso auswählbar wie eine Kategorie").
//
// Die Auswahl wird als "kategorie:<id>" bzw. "ruecklage:<id>" codiert, damit
// ein einziges <select> für beide Gruppen reicht.
//
// Ausbaustufe 5: Die Erfassung funktioniert auch ohne Verbindung (Abschnitt
// 4). Die Auswahlliste fällt dafür auf den letzten bekannten Stand zurück
// (auswahlCache.js), eine Buchung ohne Verbindung landet in der lokalen
// Warteschlange (offlineWarteschlange.js) und wird automatisch nachgeliefert,
// sobald wieder Verbindung besteht (siehe App.jsx).
export function Schnellerfassung({ onGebucht }) {
  const [kategorien, setKategorien] = useState([])
  const [ruecklagen, setRuecklagen] = useState([])
  const [auswahl, setAuswahl] = useState(null)
  const [betrag, setBetrag] = useState('')
  const [stichwoerterText, setStichwoerterText] = useState('')
  const [mehrAnzeigen, setMehrAnzeigen] = useState(false)
  const [datum, setDatum] = useState(heuteAlsIso())
  const [notiz, setNotiz] = useState('')
  const [wirdGespeichert, setWirdGespeichert] = useState(false)
  const [fehler, setFehler] = useState(null)
  const [wartend, setWartend] = useState(() => warteschlangeGroesse())

  // Die Anzeige der Warteschlangen-Größe hier ist reine Information für die
  // Nutzerin — übertragen wird an zentraler Stelle (App.jsx), damit nicht zwei
  // Stellen gleichzeitig versuchen, dieselbe Buchung zu senden. Nach "online"
  // kurz warten, bis der zentrale Lauf fertig ist, dann neu zählen.
  useEffect(() => {
    function aktualisieren() {
      setWartend(warteschlangeGroesse())
    }
    function beiVerbindung() {
      setTimeout(aktualisieren, 1500)
    }
    window.addEventListener('online', beiVerbindung)
    return () => window.removeEventListener('online', beiVerbindung)
  }, [])

  useEffect(() => {
    let abgebrochen = false

    async function laden() {
      let alleKategorien
      let zuletztIds
      let alleRuecklagen
      try {
        ;[alleKategorien, zuletztIds, alleRuecklagen] = await Promise.all([
          kategorienLaden({ arten: ['variabel', 'einnahme'] }),
          zuletztGenutzteKategorieIds(),
          ruecklagenLaden(),
        ])
        auswahlSpeichern({ kategorien: alleKategorien, ruecklagen: alleRuecklagen, zuletztIds })
      } catch (e) {
        // Ohne Verbindung auf den letzten bekannten Stand zurückfallen, statt
        // gar keine Auswahl anzubieten (siehe Kommentar in auswahlCache.js).
        const zwischengespeichert = auswahlLaden()
        if (!zwischengespeichert) {
          if (!abgebrochen) setFehler(e.message)
          return
        }
        alleKategorien = zwischengespeichert.kategorien
        zuletztIds = zwischengespeichert.zuletztIds
        alleRuecklagen = zwischengespeichert.ruecklagen
      }
      if (abgebrochen) return

      const sortiert = [...alleKategorien].sort((a, b) => {
        const indexA = zuletztIds.indexOf(a.id)
        const indexB = zuletztIds.indexOf(b.id)
        const rangA = indexA === -1 ? zuletztIds.length : indexA
        const rangB = indexB === -1 ? zuletztIds.length : indexB
        if (rangA !== rangB) return rangA - rangB
        return (a.sortierung ?? 0) - (b.sortierung ?? 0)
      })

      setKategorien(sortiert)
      setRuecklagen(alleRuecklagen)
      setAuswahl((aktuell) => aktuell ?? (sortiert[0] ? `kategorie:${sortiert[0].id}` : null))
    }

    laden().catch((e) => setFehler(e.message))
    return () => {
      abgebrochen = true
    }
  }, [])

  const [auswahlTyp, auswahlId] = auswahl ? auswahl.split(':') : [null, null]
  const ausgewaehlteKategorie =
    auswahlTyp === 'kategorie' ? kategorien.find((k) => k.id === auswahlId) : null
  const ausgewaehlteRuecklage =
    auswahlTyp === 'ruecklage' ? ruecklagen.find((r) => r.id === auswahlId) : null

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)

    const betragZahl = parseFloat(betrag.replace(',', '.'))
    if (
      (!ausgewaehlteKategorie && !ausgewaehlteRuecklage) ||
      isNaN(betragZahl) ||
      betragZahl <= 0
    ) {
      setFehler('Bitte Betrag und Kategorie bzw. Rücklagentopf angeben.')
      return
    }

    const stichwoerter = stichwoerterText
      .split(',')
      .map((wort) => wort.trim())
      .filter(Boolean)

    const buchungsDaten = {
      betrag: betragZahl,
      kategorie: ausgewaehlteKategorie,
      ruecklage: ausgewaehlteRuecklage,
      datum,
      notiz,
      stichwoerter,
    }

    setWirdGespeichert(true)
    try {
      if (!navigator.onLine) {
        // Erst gar nicht versuchen und auf einen Timeout warten, wenn der
        // Browser schon weiß, dass keine Verbindung besteht.
        throw new Error('kein Netz')
      }
      await buchungErstellen(buchungsDaten)
    } catch (e) {
      if (istVerbindungsFehler(e)) {
        // Abschnitt 4: ohne Verbindung lokal zwischenspeichern statt Fehler
        // anzeigen — beim nächsten Verbindungsaufbau wird automatisch
        // nachgeliefert (siehe App.jsx).
        setWartend(warteschlangeHinzufuegen(buchungsDaten))
      } else {
        setFehler(e.message)
        setWirdGespeichert(false)
        return
      }
    }

    setBetrag('')
    setStichwoerterText('')
    setNotiz('')
    setDatum(heuteAlsIso())
    setWirdGespeichert(false)
    onGebucht?.()
  }

  const keineAuswahlMoeglich = kategorien.length === 0 && ruecklagen.length === 0

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
    >
      <input
        type="text"
        inputMode="decimal"
        placeholder="Betrag"
        value={betrag}
        onChange={(e) => setBetrag(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
      />

      {!keineAuswahlMoeglich ? (
        <select
          value={auswahl ?? ''}
          onChange={(e) => setAuswahl(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
        >
          {kategorien.length > 0 && (
            <optgroup label="Kategorien">
              {kategorien.map((kategorie) => (
                <option key={kategorie.id} value={`kategorie:${kategorie.id}`}>
                  {kategorie.name}
                </option>
              ))}
            </optgroup>
          )}
          {ruecklagen.length > 0 && (
            <optgroup label="Rücklagentöpfe">
              {ruecklagen.map((ruecklage) => (
                <option key={ruecklage.id} value={`ruecklage:${ruecklage.id}`}>
                  {ruecklage.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      ) : (
        <p className="text-sm text-slate-400">
          Noch keine Kategorien — leg zuerst eine an (Zahnrad oben).
        </p>
      )}

      <input
        type="text"
        placeholder="Stichwörter (z. B. Urlaub, Geschenk)"
        value={stichwoerterText}
        onChange={(e) => setStichwoerterText(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
      />

      <button
        type="button"
        onClick={() => setMehrAnzeigen((v) => !v)}
        className="text-sm text-slate-500 underline"
      >
        {mehrAnzeigen ? 'weniger' : 'mehr (Datum, Notiz)'}
      </button>

      {mehrAnzeigen && (
        <div className="space-y-2">
          <div>
            <label className="mb-1 block text-xs text-slate-500">Datum</label>
            <input
              type="date"
              value={datum}
              onChange={(e) => setDatum(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-500">Notiz</label>
            <input
              type="text"
              value={notiz}
              onChange={(e) => setNotiz(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {fehler && <p className="text-sm text-red-600">{fehler}</p>}

      <button
        type="submit"
        disabled={wirdGespeichert || (!ausgewaehlteKategorie && !ausgewaehlteRuecklage)}
        className="w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {wirdGespeichert ? 'Wird gebucht …' : 'Buchen'}
      </button>

      {wartend > 0 && (
        <p className="text-xs text-amber-600">
          {wartend} {wartend === 1 ? 'Buchung' : 'Buchungen'} noch nicht übertragen — wird
          automatisch nachgeliefert, sobald wieder Verbindung besteht.
        </p>
      )}
    </form>
  )
}
