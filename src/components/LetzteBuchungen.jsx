import { useCallback, useEffect, useState } from 'react'
import { letzteBuchungenLaden, buchungLoeschen } from '../lib/buchungen'
import { kategorienLaden } from '../lib/kategorien'
import { ruecklagenLaden } from '../lib/ruecklagen'
import { formatBetrag, formatDatum } from '../logik/format'
import { BuchungBearbeiten } from './BuchungBearbeiten'
import { RuecklagenBuchungBearbeiten } from './RuecklagenBuchungBearbeiten'

// Übersicht der zuletzt erfassten Buchungen über alle Kategorien und
// Rücklagentöpfe hinweg (Wunsch der Nutzerin: nach "kreuz und quer" per
// Erinnerung erfassten Ausgaben soll sich gegen den Kontoauszug abgleichen
// lassen, ohne jede Kategorie einzeln aufzurufen). Zeigt die zuletzt
// *erfassten* Buchungen (nicht nach Buchungsdatum sortiert), damit gerade
// nachgetragene Posten oben stehen.
//
// Bekannte, bewusst in Kauf genommene Einschränkung (geteilt mit der
// bestehenden Buchungsliste je Kategorie): Wurde eine hier erscheinende
// Kategorie inzwischen ausgeblendet, fehlt sie in der Auswahl des
// Bearbeiten-Dialogs. Betrifft nur das Bearbeiten, nicht die Anzeige.
export function LetzteBuchungen({ limit = 20, aktualisierenSignal }) {
  const [buchungen, setBuchungen] = useState([])
  const [kategorien, setKategorien] = useState([])
  const [ruecklagen, setRuecklagen] = useState([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)
  const [bearbeiteteBuchung, setBearbeiteteBuchung] = useState(null)

  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    setLaedt(true)
    Promise.all([
      letzteBuchungenLaden(limit),
      kategorienLaden({ arten: ['variabel', 'einnahme'] }),
      ruecklagenLaden(),
    ])
      .then(([geladeneBuchungen, alleKategorien, alleRuecklagen]) => {
        if (abgebrochen) return
        setBuchungen(geladeneBuchungen)
        setKategorien(alleKategorien)
        setRuecklagen(alleRuecklagen)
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
    // aktualisierenSignal: lädt neu, sobald im übergeordneten Bildschirm eine
    // neue Buchung erfasst wurde (z. B. Zähler aus der Schnellerfassung).
  }, [limit, version, aktualisierenSignal])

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
    <div>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">Letzte Buchungen</h3>

      {laedt && <p className="text-sm text-slate-400">Wird geladen …</p>}
      {fehler && <p className="text-sm text-red-600">{fehler}</p>}

      {!laedt && buchungen.length === 0 && (
        <p className="text-sm text-slate-400">Noch keine Buchungen erfasst.</p>
      )}

      {buchungen.length > 0 && (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {buchungen.map((buchung) => (
            <li key={buchung.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <div className="font-medium text-slate-900">
                  {formatBetrag(buchung.betrag)}
                  <span className="ml-2 font-normal text-slate-500">
                    {buchung.ruecklagen
                      ? `Topf „${buchung.ruecklagen.name}“`
                      : (buchung.kategorien?.name ?? '—')}
                  </span>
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

      {bearbeiteteBuchung && bearbeiteteBuchung.ruecklage_id && (
        <RuecklagenBuchungBearbeiten
          buchung={bearbeiteteBuchung}
          ruecklage={
            ruecklagen.find((r) => r.id === bearbeiteteBuchung.ruecklage_id) ?? {
              id: bearbeiteteBuchung.ruecklage_id,
            }
          }
          onFertig={() => {
            setBearbeiteteBuchung(null)
            neuLaden()
          }}
          onAbbrechen={() => setBearbeiteteBuchung(null)}
        />
      )}

      {bearbeiteteBuchung && !bearbeiteteBuchung.ruecklage_id && (
        <BuchungBearbeiten
          buchung={bearbeiteteBuchung}
          // Die Kategorie der Buchung ist immer wählbar, auch wenn sie sonst nicht
          // in der Liste steht (Fixkosten, Sonderzahlungen, ausgeblendete).
          kategorien={
            !bearbeiteteBuchung.kategorien ||
            kategorien.some((k) => k.id === bearbeiteteBuchung.kategorie_id)
              ? kategorien
              : [bearbeiteteBuchung.kategorien, ...kategorien]
          }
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
