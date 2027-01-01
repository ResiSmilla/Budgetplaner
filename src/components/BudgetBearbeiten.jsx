import { useState } from 'react'
import { budgetSetzen } from '../lib/budgets'
import { betragLesen, monatsname } from '../logik/format'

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
    <div className="schleier">
      <form onSubmit={handleSubmit} className="dialog">
        <h3 className="text-base font-semibold text-tinte">Budget für {kategorie.name}</h3>
        <p className="text-xs text-leise">
          Gilt ab {monatsname(monat)} {monat.slice(0, 4)}, bis du es änderst.
        </p>

        <div>
          <label className="mb-1 block text-xs text-leise">Monatsbudget</label>
          <input
            type="text"
            inputMode="decimal"
            autoFocus
            value={betrag}
            onChange={(e) => setBetrag(e.target.value)}
            className="feld"
          />
        </div>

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
