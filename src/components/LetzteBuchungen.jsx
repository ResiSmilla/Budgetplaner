import { useCallback, useEffect, useState } from 'react'
import { letzteBuchungenLaden, buchungLoeschen } from '../lib/buchungen'
import { kategorienLaden } from '../lib/kategorien'
import { ruecklagenLaden } from '../lib/ruecklagen'
import { BuchungsZeilen } from './BuchungsZeilen'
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
      setBearbeiteteBuchung(null)
      neuLaden()
    } catch (e) {
      window.alert(e.message)
    }
  }

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Letzte Buchungen</h2>

      {laedt && <p className="text-sm text-leise">Wird geladen …</p>}
      {fehler && <p className="text-sm text-bordeaux">{fehler}</p>}

      {!laedt && buchungen.length === 0 && (
        <p className="text-sm text-leise">Noch keine Buchungen erfasst.</p>
      )}

      {buchungen.length > 0 && (
        <BuchungsZeilen
          buchungen={buchungen}
          titelVon={(b) =>
            b.ruecklagen ? `Topf „${b.ruecklagen.name}“` : (b.kategorien?.name ?? '—')
          }
          onWaehlen={setBearbeiteteBuchung}
        />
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
          onLoeschen={handleLoeschen}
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
          onLoeschen={handleLoeschen}
        />
      )}
    </div>
  )
}
