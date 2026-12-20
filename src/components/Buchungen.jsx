import { useState } from 'react'
import { Schnellerfassung } from './Schnellerfassung'
import { LetzteBuchungen } from './LetzteBuchungen'

// Eigener Bildschirm für die Erfassung von Ein- und Ausgaben (Ausbaustufe-4-
// Nachbesserung auf Wunsch der Nutzerin: vorher saß die Schnellerfassung fest
// am unteren Rand der Startseite, das sollte für eine übersichtlichere
// Startseite in einen eigenen Bildschirm wandern, wie Planung oder Fixkosten).
// Bleibt nach einer Buchung bewusst auf der Seite stehen und zeigt kurz eine
// Bestätigung, damit sich mehrere Buchungen hintereinander erfassen lassen,
// ohne jedes Mal neu zu navigieren (Abschnitt 2: "eine Buchung muss in unter
// fünf Sekunden erfasst sein").
//
// Darunter die Liste "Letzte Buchungen" (Wunsch der Nutzerin): nach
// Erinnerung "kreuz und quer" erfasste Ausgaben lassen sich hier direkt
// gegen den Kontoauszug abgleichen, ohne jede Kategorie einzeln aufzurufen.
export function Buchungen({ onZurueck }) {
  const [zuletztGebucht, setZuletztGebucht] = useState(0)

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-6">
      <button onClick={onZurueck} className="text-sm text-slate-500">
        ‹ Zurück
      </button>

      <h2 className="text-lg font-semibold text-slate-900">Buchungen</h2>

      {zuletztGebucht > 0 && (
        <p className="text-sm text-emerald-600">✓ Gebucht</p>
      )}

      <Schnellerfassung onGebucht={() => setZuletztGebucht((n) => n + 1)} />

      <LetzteBuchungen limit={10} aktualisierenSignal={zuletztGebucht} />
    </div>
  )
}
