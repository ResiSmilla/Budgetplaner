import { useState } from 'react'
import { Seitenkopf } from './Bausteine'
import { LetzteBuchungen } from './LetzteBuchungen'
import { Schnellerfassung } from './Schnellerfassung'

// Buchen und darunter die zuletzt erfassten Buchungen, zum Abgleich mit dem
// Kontoauszug. Bleibt nach dem Buchen stehen, damit sich mehrere Buchungen
// hintereinander erfassen lassen.
export function Buchungen() {
  const [zuletztGebucht, setZuletztGebucht] = useState(0)

  return (
    <>
      <Seitenkopf titel="Neue Buchung" />
      <div className="seite space-y-6">
        {zuletztGebucht > 0 && (
          <p role="status" className="rounded-md bg-gut-hell px-4 py-3 font-medium text-gut">
            ✓ Gebucht
          </p>
        )}
        <Schnellerfassung onGebucht={() => setZuletztGebucht((n) => n + 1)} />
        <LetzteBuchungen aktualisierenSignal={zuletztGebucht} />
      </div>
    </>
  )
}
