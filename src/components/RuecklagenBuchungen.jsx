import { useCallback, useEffect, useState } from 'react'
import { buchungenDerRuecklageLaden, buchungLoeschen } from '../lib/buchungen'
import { formatBetrag, formatDatum } from '../logik/format'
import { RuecklagenBuchungBearbeiten } from './RuecklagenBuchungBearbeiten'

// Alle Buchungen gegen einen Rücklagentopf, nicht nur die des laufenden
// Monats — der Bestand sammelt sich über die gesamte Lebensdauer des Topfs.
export function RuecklagenBuchungen({ ruecklage, onZurueck }) {
  const [buchungen, setBuchungen] = useState([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)
  const [bearbeiteteBuchung, setBearbeiteteBuchung] = useState(null)

  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    setLaedt(true)
    buchungenDerRuecklageLaden(ruecklage.id)
      .then((daten) => {
        if (!abgebrochen) setBuchungen(daten)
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
  }, [ruecklage.id, version])

  async function handleLoeschen(id) {
    if (!window.confirm('Diese Buchung wirklich löschen?')) return
    try {
      await buchungLoeschen(id)
      neuLaden()
    } catch (e) {
      setFehler(e.message)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-6">
      <button onClick={onZurueck} className="mb-4 text-sm text-slate-500">
        ‹ Zurück
      </button>

      <h2 className="mb-1 text-lg font-semibold text-slate-900">{ruecklage.name}</h2>
      <p className="mb-4 text-sm text-slate-500">Alle Buchungen gegen diesen Topf</p>

      {laedt && <p className="text-sm text-slate-400">Wird geladen …</p>}
      {fehler && <p className="text-sm text-red-600">{fehler}</p>}

      {!laedt && buchungen.length === 0 && (
        <p className="text-sm text-slate-400">Noch keine Buchungen gegen diesen Topf.</p>
      )}

      {buchungen.length > 0 && (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {buchungen.map((buchung) => (
            <li
              key={buchung.id}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <div>
                <div className="font-medium text-slate-900">
                  {formatBetrag(buchung.betrag)}
                </div>
                <div className="text-slate-400">
                  {formatDatum(buchung.datum)}
                  {buchung.notiz ? ` · ${buchung.notiz}` : ''}
                  {buchung.stichwoerter?.length ? ` · ${buchung.stichwoerter.join(', ')}` : ''}
                </div>
              </div>
              <div className="flex shrink-0 gap-3 pl-3">
                <button
                  onClick={() => setBearbeiteteBuchung(buchung)}
                  className="text-slate-500 underline"
                >
                  bearbeiten
                </button>
                <button
                  onClick={() => handleLoeschen(buchung.id)}
                  className="text-red-500 underline"
                >
                  löschen
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {bearbeiteteBuchung && (
        <RuecklagenBuchungBearbeiten
          buchung={bearbeiteteBuchung}
          ruecklage={ruecklage}
          onFertig={() => {
            setBearbeiteteBuchung(null)
            neuLaden()
          }}
          onAbbrechen={() => setBearbeiteteBuchung(null)}
        />
      )}
    </div>
  )
}
