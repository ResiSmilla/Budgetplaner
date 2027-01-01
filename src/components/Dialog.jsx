import { useState } from 'react'

export const FELD = 'feld'

export function Feld({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-leise">{label}</span>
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
    <div className="schleier">
      <form onSubmit={handleSubmit} className="dialog">
        <h3 className="text-base font-semibold text-tinte">{titel}</h3>
        {hinweis && <p className="text-sm text-leise">{hinweis}</p>}
        {children}
        {fehler && <p className="text-sm text-bordeaux">{fehler}</p>}
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onAbbrechen} className="knopf-neben">
            Abbrechen
          </button>
          <button type="submit" disabled={wirdGespeichert} className="knopf">
            {wirdGespeichert ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        </div>
      </form>
    </div>
  )
}
