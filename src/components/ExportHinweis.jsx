import { useEffect, useState } from 'react'
import { letztenExportLaden } from '../lib/sicherung'
import { exportFaellig } from '../logik/sicherung'
import { formatJsDatum } from '../logik/format'

// Dezenter Hinweis auf der Startseite (Abschnitt 8), wenn der letzte Export
// mehr als 30 Tage zurückliegt. Ohne Verbindung bleibt er einfach aus.
export function ExportHinweis({ onOeffnen }) {
  const [text, setText] = useState(null)

  useEffect(() => {
    let abgebrochen = false
    letztenExportLaden()
      .then((letzter) => {
        if (abgebrochen || !exportFaellig(letzter)) return
        setText(
          letzter
            ? `Letzte Datensicherung: ${formatJsDatum(new Date(letzter))}`
            : 'Noch keine Datensicherung erstellt'
        )
      })
      .catch(() => {})
    return () => {
      abgebrochen = true
    }
  }, [])

  if (!text) return null
  return (
    <p className="text-xs text-slate-600">
      {text} ·{' '}
      <button onClick={onOeffnen} className="underline hover:text-slate-900">
        jetzt sichern
      </button>
    </p>
  )
}
