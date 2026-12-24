import { useState } from 'react'
import { Kategorienverwaltung } from './Kategorienverwaltung'
import { Datensicherung } from './Datensicherung'

// Bildschirm 7 aus Abschnitt 7: Kategorien verwalten, Export und Import.
const REITER = { kategorien: 'Kategorien', sicherung: 'Datensicherung' }

export function Einstellungen({ startReiter = 'kategorien', onZurueck }) {
  const [reiter, setReiter] = useState(startReiter)

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-6">
      <button onClick={onZurueck} className="text-sm text-slate-500">
        ‹ Zurück
      </button>

      <h2 className="text-lg font-semibold text-slate-900">Einstellungen</h2>

      <div className="flex gap-2">
        {Object.entries(REITER).map(([wert, label]) => (
          <button
            key={wert}
            onClick={() => setReiter(wert)}
            aria-pressed={reiter === wert}
            className={`flex-1 rounded-md border px-3 py-2 text-sm font-medium ${
              reiter === wert
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {reiter === 'kategorien' ? <Kategorienverwaltung /> : <Datensicherung />}
    </div>
  )
}
