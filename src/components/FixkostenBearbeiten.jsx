import { useState } from 'react'
import { fixkostenErstellen, fixkostenAktualisieren } from '../lib/fixkosten'
import { betragLesen } from '../logik/format'

const RHYTHMUS_LABEL = {
  monatlich: 'Monatlich',
  vierteljaehrlich: 'Vierteljährlich',
  halbjaehrlich: 'Halbjährlich',
  jaehrlich: 'Jährlich',
}

// Legt eine neue Fixkosten-/Sparraten-Position an oder bearbeitet die
// Stammdaten einer bestehenden. Der laufende Betrag wird separat über
// FixbetragBearbeiten gepflegt (zeitvariable Beträge, Abschnitt 5).
//
// Bei Schulden trägt die Nutzerin nur ein, was heute noch offen ist. In der
// Datenbank steht weiterhin der Gesamtbetrag (offen + bereits gezahlt).
export function FixkostenBearbeiten({
  posten,
  kategorien,
  positionen,
  gezahltJeKategorie,
  onFertig,
  onAbbrechen,
}) {
  const istNeu = !posten

  // Nur aktive Kategorien stehen zur Auswahl (Abschnitt 13: Ausblenden soll
  // neue Zuordnungen verhindern). Wurde die bisher zugeordnete Kategorie einer
  // bestehenden Position inzwischen ausgeblendet, bleibt sie hier trotzdem als
  // Option sichtbar, damit die vorhandene Zuordnung nicht verloren geht oder
  // unbemerkt überschrieben wird.
  const kategorienZurAuswahl =
    posten && !kategorien.some((k) => k.id === posten.kategorie_id)
      ? [
          {
            id: posten.kategorie_id,
            name: `${posten.kategorien?.name ?? 'unbekannt'} (ausgeblendet)`,
            art: posten.kategorien?.art,
          },
          ...kategorien,
        ]
      : kategorien

  const [name, setName] = useState(posten?.name ?? '')
  const [kategorieId, setKategorieId] = useState(posten?.kategorie_id ?? kategorien[0]?.id ?? '')
  const [rhythmus, setRhythmus] = useState(posten?.rhythmus ?? 'monatlich')
  const [naechsteFaelligkeit, setNaechsteFaelligkeit] = useState(
    posten?.naechste_faelligkeit ?? ''
  )
  const [laeuftVon, setLaeuftVon] = useState(posten?.laeuft_von ?? '')
  const [laeuftBis, setLaeuftBis] = useState(posten?.laeuft_bis ?? '')
  const [offen, setOffen] = useState(() => {
    if (posten?.gesamtbetrag == null) return ''
    const rest = Number(posten.gesamtbetrag) - (gezahltJeKategorie[posten.kategorie_id] ?? 0)
    return String(Math.max(0, Math.round(rest * 100) / 100)).replace('.', ',')
  })
  const [anfangsbetrag, setAnfangsbetrag] = useState('')
  const [fehler, setFehler] = useState(null)
  const [wirdGespeichert, setWirdGespeichert] = useState(false)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)

    if (!name.trim() || !kategorieId || !naechsteFaelligkeit) {
      setFehler('Bitte Name, Kategorie und nächste Fälligkeit angeben.')
      return
    }

    const offenZahl = offen.trim() ? betragLesen(offen) : null
    if (offenZahl != null && !(offenZahl >= 0)) {
      setFehler('Bitte einen gültigen offenen Betrag angeben oder das Feld leer lassen.')
      return
    }
    // Gezahltes wird je Kategorie gezählt. Teilen sich zwei Positionen eine
    // Kategorie, würde die Restschuld zu schnell sinken.
    if (
      positionen.some(
        (p) =>
          p.id !== posten?.id &&
          p.kategorie_id === kategorieId &&
          (offenZahl != null || p.gesamtbetrag != null)
      )
    ) {
      setFehler(
        'Eine Schuld braucht eine eigene Kategorie, sonst stimmt die Restschuld nicht. Bitte in den Einstellungen eine anlegen (Art Fixkosten).'
      )
      return
    }
    const gesamtbetragZahl =
      offenZahl != null ? offenZahl + (gezahltJeKategorie[kategorieId] ?? 0) : null

    setWirdGespeichert(true)
    try {
      if (istNeu) {
        const anfangsbetragZahl = betragLesen(anfangsbetrag)
        if (isNaN(anfangsbetragZahl) || anfangsbetragZahl <= 0) {
          setFehler('Bitte einen gültigen aktuellen Betrag angeben.')
          setWirdGespeichert(false)
          return
        }
        await fixkostenErstellen({
          name: name.trim(),
          kategorieId,
          rhythmus,
          naechsteFaelligkeit,
          laeuftVon: laeuftVon || null,
          laeuftBis: laeuftBis || null,
          gesamtbetrag: gesamtbetragZahl,
          anfangsbetrag: anfangsbetragZahl,
        })
      } else {
        await fixkostenAktualisieren(posten.id, {
          name: name.trim(),
          kategorie_id: kategorieId,
          rhythmus,
          naechste_faelligkeit: naechsteFaelligkeit,
          laeuft_von: laeuftVon || null,
          laeuft_bis: laeuftBis || null,
          gesamtbetrag: gesamtbetragZahl,
        })
      }
      onFertig()
    } catch (e) {
      setFehler(e.message)
    } finally {
      setWirdGespeichert(false)
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/30 px-4 py-8">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-3 rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-slate-900">
          {istNeu ? 'Neue Fixkosten-/Sparraten-Position' : 'Position bearbeiten'}
        </h3>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Kategorie</label>
          <select
            value={kategorieId}
            onChange={(e) => setKategorieId(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          >
            {kategorienZurAuswahl.length === 0 && (
              <option value="">Erst Kategorie vom Typ Fixkosten/Sparen anlegen</option>
            )}
            {kategorienZurAuswahl.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name} ({k.art === 'sparen' ? 'Sparen' : 'Fixkosten'})
              </option>
            ))}
          </select>
        </div>

        {istNeu && (
          <div>
            <label className="mb-1 block text-xs text-slate-500">Aktueller Betrag</label>
            <input
              type="text"
              inputMode="decimal"
              value={anfangsbetrag}
              onChange={(e) => setAnfangsbetrag(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs text-slate-500">Rhythmus</label>
          <select
            value={rhythmus}
            onChange={(e) => setRhythmus(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          >
            {Object.entries(RHYTHMUS_LABEL).map(([wert, label]) => (
              <option key={wert} value={wert}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Nächste Fälligkeit</label>
          <input
            type="date"
            value={naechsteFaelligkeit}
            onChange={(e) => setNaechsteFaelligkeit(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-slate-500">Läuft von (optional)</label>
            <input
              type="month"
              value={laeuftVon}
              onChange={(e) => setLaeuftVon(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs text-slate-500">Läuft bis (optional)</label>
            <input
              type="month"
              value={laeuftBis}
              onChange={(e) => setLaeuftBis(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">
            Heute noch offen (optional, nur bei Schulden)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={offen}
            onChange={(e) => setOffen(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        {fehler && <p className="text-sm text-red-600">{fehler}</p>}

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onAbbrechen}
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            disabled={wirdGespeichert}
            className="flex-1 rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {wirdGespeichert ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        </div>
      </form>
    </div>
  )
}
