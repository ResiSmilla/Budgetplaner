import { useCallback, useEffect, useState } from 'react'
import { buchungenDerRuecklageLaden, buchungLoeschen } from '../lib/buchungen'
import { Seitenkopf } from './Bausteine'
import { BuchungsZeilen } from './BuchungsZeilen'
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
      setBearbeiteteBuchung(null)
      neuLaden()
    } catch (e) {
      window.alert(e.message)
    }
  }

  return (
    <>
      <Seitenkopf titel={ruecklage.name} onZurueck={onZurueck}>
        <p className="text-leise">Alle Buchungen gegen diesen Topf</p>
      </Seitenkopf>
      <div className="seite">
        {laedt && <p className="text-sm text-leise">Wird geladen …</p>}
        {fehler && <p className="text-sm text-bordeaux">{fehler}</p>}

        {!laedt && buchungen.length === 0 && (
          <p className="text-sm text-leise">Noch keine Buchungen gegen diesen Topf.</p>
        )}

        {buchungen.length > 0 && (
          <BuchungsZeilen buchungen={buchungen} onWaehlen={setBearbeiteteBuchung} />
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
            onLoeschen={handleLoeschen}
          />
        )}
      </div>
    </>
  )
}
