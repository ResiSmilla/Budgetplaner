import { useState } from 'react'

export const FELD =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none'

export function Feld({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-slate-600">{label}</span>
      {children}
    </label>
  )
}

// Rahmen für kleine Formulare: Titel, Felder, Fehlermeldung, Knöpfe.
// onSpeichern darf einen Fehler werfen, die Meldung erscheint im Formular.
export function Dialog({ titel, hinweis, onSpeichern, onAbbrechen, children }) {
  const [fehler, setFehler] = useState(null)
  const [wirdGespeichert, setWirdGespeichert] = useState(false)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)
    setWirdGespeichert(true)
    try {
      await onSpeichern()
    } catch (e) {
      setFehler(e.message)
      setWirdGespeichert(false)
    }
  }

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-black/30 px-4 py-8">
      <form
        onSubmit={handleSubmit}
        className="mx-auto w-full max-w-sm space-y-3 rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-slate-900">{titel}</h3>
        {hinweis && <p className="text-sm text-slate-600">{hinweis}</p>}
        {children}
        {fehler && <p className="text-sm text-red-700">{fehler}</p>}
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onAbbrechen}
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            disabled={wirdGespeichert}
            className="flex-1 rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {wirdGespeichert ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        </div>
      </form>
    </div>
  )
}
