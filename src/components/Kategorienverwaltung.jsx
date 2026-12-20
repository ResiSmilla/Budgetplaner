import { useCallback, useEffect, useState } from 'react'
import { kategorienLaden, kategorieErstellen, kategorieAktualisieren } from '../lib/kategorien'

// Löschen gibt es bewusst nicht: eine Kategorie könnte schon Buchungen haben,
// und die Fremdschlüssel-Regel (ON DELETE RESTRICT) würde das ohnehin
// verhindern. Ausblenden (aktiv = false) ist der sichere Weg.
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

export function Kategorienverwaltung({ onZurueck }) {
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
        // Alphabetisch statt nach der versteckten Anlage-Reihenfolge (Wunsch
        // der Nutzerin) — nur auf dieser Seite, die Startseite und die
        // Schnellerfassung behalten ihre eigene Sortierlogik.
        const sortiert = [...daten].sort((a, b) => a.name.localeCompare(b.name, 'de'))
        if (!abgebrochen) setKategorien(sortiert)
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
    <div className="mx-auto max-w-md space-y-6 px-4 py-6">
      <button onClick={onZurueck} className="text-sm text-slate-500">
        ‹ Zurück
      </button>

      <h2 className="text-lg font-semibold text-slate-900">Kategorien verwalten</h2>

      {fehler && <p className="text-sm text-red-600">{fehler}</p>}
      {laedt && <p className="text-sm text-slate-400">Wird geladen …</p>}

      {kategorien.length > 0 && (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {kategorien.map((kategorie) =>
            bearbeitung?.id === kategorie.id ? (
              <li key={kategorie.id} className="px-4 py-3">
                <form onSubmit={handleBearbeitungSpeichern} className="space-y-2">
                  <input
                    type="text"
                    placeholder="Name"
                    value={bearbeitung.name}
                    onChange={(e) =>
                      setBearbeitung({ ...bearbeitung, name: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Gruppe (optional)"
                    value={bearbeitung.gruppe}
                    onChange={(e) =>
                      setBearbeitung({ ...bearbeitung, gruppe: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
                  />
                  <select
                    value={bearbeitung.art}
                    onChange={(e) =>
                      setBearbeitung({ ...bearbeitung, art: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
                  >
                    {Object.entries(ART_LABEL).map(([wert, label]) => (
                      <option key={wert} value={wert}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
                    >
                      Speichern
                    </button>
                    <button
                      type="button"
                      onClick={abbrechenBearbeiten}
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
                    >
                      Abbrechen
                    </button>
                  </div>
                </form>
              </li>
            ) : (
              <li
                key={kategorie.id}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <div>
                  <div
                    className={
                      kategorie.aktiv ? 'text-slate-900' : 'text-slate-400 line-through'
                    }
                  >
                    {kategorie.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {ART_LABEL[kategorie.art] ?? kategorie.art}
                    {kategorie.gruppe ? ` · ${kategorie.gruppe}` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 gap-3 pl-3">
                  <button
                    onClick={() => startBearbeiten(kategorie)}
                    className="text-slate-500 underline"
                  >
                    bearbeiten
                  </button>
                  <button
                    onClick={() => handleAktivSchalten(kategorie)}
                    className="text-slate-500 underline"
                  >
                    {kategorie.aktiv ? 'ausblenden' : 'einblenden'}
                  </button>
                </div>
              </li>
            )
          )}
        </ul>
      )}

      <form
        onSubmit={handleNeueKategorie}
        className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
      >
        <h3 className="text-sm font-medium text-slate-700">Neue Kategorie</h3>

        <input
          type="text"
          placeholder="Name"
          value={neuerName}
          onChange={(e) => setNeuerName(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
        />

        <input
          type="text"
          placeholder="Gruppe (optional)"
          value={neueGruppe}
          onChange={(e) => setNeueGruppe(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
        />

        <select
          value={neueArt}
          onChange={(e) => setNeueArt(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
        >
          {Object.entries(ART_LABEL).map(([wert, label]) => (
            <option key={wert} value={wert}>
              {label}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Anlegen
        </button>
      </form>
    </div>
  )
}
