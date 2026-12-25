import { useState } from 'react'
import { budgetSetzen } from '../lib/budgets'
import { betragLesen } from '../logik/format'

export function BudgetBearbeiten({ kategorie, monat, aktuellesBudget, onFertig, onAbbrechen }) {
  const [betrag, setBetrag] = useState(
    aktuellesBudget != null ? String(aktuellesBudget).replace('.', ',') : ''
  )
  const [fehler, setFehler] = useState(null)
  const [wirdGespeichert, setWirdGespeichert] = useState(false)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)

    const betragZahl = betragLesen(betrag)
    if (isNaN(betragZahl) || betragZahl < 0) {
      setFehler('Bitte ein gültiges Budget angeben (0 ist erlaubt).')
      return
    }

    setWirdGespeichert(true)
    try {
      await budgetSetzen({ kategorieId: kategorie.id, monat, betrag: betragZahl })
      onFertig()
    } catch (e) {
      setFehler(e.message)
    } finally {
      setWirdGespeichert(false)
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/30 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-3 rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-slate-900">
          Budget für {kategorie.name}
        </h3>
        <p className="text-xs text-slate-600">Gilt ab diesem Monat, bis du es änderst.</p>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Monatsbudget</label>
          <input
            type="text"
            inputMode="decimal"
            autoFocus
            value={betrag}
            onChange={(e) => setBetrag(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        {fehler && <p className="text-sm text-red-600">{fehler}</p>}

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
