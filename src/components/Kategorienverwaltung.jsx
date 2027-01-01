import { useCallback, useEffect, useState } from 'react'
import {
  kategorienLaden,
  kategorieErstellen,
  kategorieAktualisieren,
  kategorieLoeschen,
} from '../lib/kategorien'
import { Umschalter } from './Bausteine'

// Ausblenden behält alles, Löschen geht nur, solange nichts mehr an der
// Kategorie hängt (siehe kategorieLoeschen).
//
// Seit Ausbaustufe 4 gibt es zusätzlich die Arten "fix" und "sparen" — sie
// werden nicht budgetiert und erscheinen nicht in der Kategorienliste mit
// Balken (Abschnitt 3), sondern hängen an Fixkosten-/Sparraten-Positionen
// (siehe FixkostenRuecklagen.jsx).
const ART_LABEL = {
  variabel: 'Ausgabe (variabel)',
  einnahme: 'Einnahme',
  fix: 'Fixkosten',
  sparen: 'Sparen',
}

const SORTIERUNG = { alphabet: 'A bis Z', gruppe: 'Gruppe', art: 'Art' }
const AUSGEBLENDET = 'Ausgeblendet'
const OHNE_GRUPPE = 'Ohne Gruppe'

// Teilt die alphabetische Liste in Abschnitte. Ausgeblendete stehen immer
// gesammelt am Ende, damit sich dort leicht aufräumen lässt.
function abschnitte(kategorien, sortierung) {
  const titelVon = (k) => {
    if (!k.aktiv) return AUSGEBLENDET
    if (sortierung === 'gruppe') return k.gruppe || OHNE_GRUPPE
    return sortierung === 'art' ? ART_LABEL[k.art] : ''
  }
  const liste = {}
  for (const k of kategorien) (liste[titelVon(k)] ??= []).push(k)
  const rang = (titel) => [OHNE_GRUPPE, AUSGEBLENDET].indexOf(titel)
  return Object.entries(liste).sort(([a], [b]) => rang(a) - rang(b) || a.localeCompare(b, 'de'))
}

export function Kategorienverwaltung() {
  const [sortierung, setSortierung] = useState('alphabet')
  const [kategorien, setKategorien] = useState([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)

  const [neuerName, setNeuerName] = useState('')
  const [neueGruppe, setNeueGruppe] = useState('')
  const [neueArt, setNeueArt] = useState('variabel')

  const [bearbeitung, setBearbeitung] = useState(null)

  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    setLaedt(true)
    kategorienLaden({ nurAktiv: false, arten: ['variabel', 'einnahme', 'fix', 'sparen'] })
      .then((daten) => {
        if (!abgebrochen)
          setKategorien([...daten].sort((a, b) => a.name.localeCompare(b.name, 'de')))
      })
      .catch((e) => {
        if (!abgebrochen) setFehler(e.message)
      })
      .finally(() => {
        if (!abgebrochen) setLaedt(false)
      })
    return () => {
      abgebrochen = true
    }
  }, [version])

  async function handleNeueKategorie(ereignis) {
    ereignis.preventDefault()
    if (!neuerName.trim()) return
    try {
      await kategorieErstellen({
        name: neuerName.trim(),
        gruppe: neueGruppe.trim(),
        art: neueArt,
        sortierung: kategorien.length,
      })
      setNeuerName('')
      setNeueGruppe('')
      neuLaden()
    } catch (e) {
      setFehler(e.message)
    }
  }

  async function handleAktivSchalten(kategorie) {
    try {
      await kategorieAktualisieren(kategorie.id, { aktiv: !kategorie.aktiv })
      neuLaden()
    } catch (e) {
      setFehler(e.message)
    }
  }

  // Meldung als Dialog, weil sie oben auf der Seite in der langen Liste nicht
  // im Blick wäre.
  async function handleLoeschen(kategorie) {
    if (!window.confirm(`Kategorie „${kategorie.name}“ endgültig löschen?`)) return
    try {
      await kategorieLoeschen(kategorie.id)
      neuLaden()
    } catch (e) {
      window.alert(e.message)
    }
  }

  function startBearbeiten(kategorie) {
    setBearbeitung({
      id: kategorie.id,
      name: kategorie.name,
      gruppe: kategorie.gruppe ?? '',
      art: kategorie.art,
    })
  }

  function abbrechenBearbeiten() {
    setBearbeitung(null)
  }

  async function handleBearbeitungSpeichern(ereignis) {
    ereignis.preventDefault()
    if (!bearbeitung.name.trim()) return
    try {
      await kategorieAktualisieren(bearbeitung.id, {
        name: bearbeitung.name.trim(),
        gruppe: bearbeitung.gruppe.trim(),
        art: bearbeitung.art,
      })
      setBearbeitung(null)
      neuLaden()
    } catch (e) {
      setFehler(e.message)
    }
  }

  return (
    <div className="space-y-6">
      {fehler && <p className="text-sm text-bordeaux">{fehler}</p>}
      {laedt && <p className="text-sm text-leise">Wird geladen …</p>}

      {kategorien.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm text-leise">Sortieren nach</p>
          <Umschalter auswahl={SORTIERUNG} wert={sortierung} onWechsel={setSortierung} />
        </div>
      )}

      {abschnitte(kategorien, sortierung).map(([titel, liste]) => (
        <section key={titel}>
          {titel && <h3 className="mb-2 text-sm font-semibold">{titel}</h3>}
          <ul className="divide-y divide-linie overflow-hidden rounded-lg bg-karte">
            {liste.map((kategorie) =>
              bearbeitung?.id === kategorie.id ? (
                <li key={kategorie.id} className="px-4 py-3">
                  <form onSubmit={handleBearbeitungSpeichern} className="space-y-2">
                    <input
                      type="text"
                      placeholder="Name"
                      value={bearbeitung.name}
                      onChange={(e) => setBearbeitung({ ...bearbeitung, name: e.target.value })}
                      className="feld"
                    />
                    <input
                      type="text"
                      placeholder="Gruppe (optional)"
                      value={bearbeitung.gruppe}
                      onChange={(e) => setBearbeitung({ ...bearbeitung, gruppe: e.target.value })}
                      className="feld"
                    />
                    <select
                      value={bearbeitung.art}
                      onChange={(e) => setBearbeitung({ ...bearbeitung, art: e.target.value })}
                      className="feld"
                    >
                      {Object.entries(ART_LABEL).map(([wert, label]) => (
                        <option key={wert} value={wert}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <button type="submit" className="knopf">
                        Speichern
                      </button>
                      <button type="button" onClick={abbrechenBearbeiten} className="knopf-neben">
                        Abbrechen
                      </button>
                    </div>
                  </form>
                </li>
              ) : (
                <li key={kategorie.id} className="px-4 py-3 text-sm">
                  <div className={kategorie.aktiv ? 'text-tinte' : 'text-leise line-through'}>
                    {kategorie.name}
                  </div>
                  <div className="text-xs text-leise">
                    {ART_LABEL[kategorie.art] ?? kategorie.art}
                    {kategorie.gruppe ? ` · ${kategorie.gruppe}` : ''}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 text-xs">
                    <button
                      onClick={() => startBearbeiten(kategorie)}
                      className="py-1 text-leise underline"
                    >
                      bearbeiten
                    </button>
                    <button
                      onClick={() => handleAktivSchalten(kategorie)}
                      className="py-1 text-leise underline"
                    >
                      {kategorie.aktiv ? 'ausblenden' : 'einblenden'}
                    </button>
                    <button
                      onClick={() => handleLoeschen(kategorie)}
                      className="py-1 text-bordeaux underline"
                    >
                      löschen
                    </button>
                  </div>
                </li>
              )
            )}
          </ul>
        </section>
      ))}

      <form onSubmit={handleNeueKategorie} className="space-y-3 rounded-lg bg-karte p-4">
        <h3 className="text-sm font-medium text-leise">Neue Kategorie</h3>

        <input
          type="text"
          placeholder="Name"
          value={neuerName}
          onChange={(e) => setNeuerName(e.target.value)}
          className="feld"
        />

        <input
          type="text"
          placeholder="Gruppe (optional)"
          value={neueGruppe}
          onChange={(e) => setNeueGruppe(e.target.value)}
          className="feld"
        />

        <select value={neueArt} onChange={(e) => setNeueArt(e.target.value)} className="feld">
          {Object.entries(ART_LABEL).map(([wert, label]) => (
            <option key={wert} value={wert}>
              {label}
            </option>
          ))}
        </select>

        <button type="submit" className="knopf">
          Anlegen
        </button>
      </form>
    </div>
  )
}
