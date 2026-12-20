import { useState } from 'react'
import { fixbetragErstellen } from '../lib/fixkosten'
import { monatAlsIso } from '../logik/format'

// Kleines Formular, um einen ab einem Monat gültigen neuen Betrag
// einzutragen (z. B. Mieterhöhung, neue Finanzierungsrate) — die Historie
// bleibt dabei erhalten (Abschnitt 5).
export function FixbetragBearbeiten({ posten, onFertig, onAbbrechen }) {
  const [gueltigAb, setGueltigAb] = useState(monatAlsIso())
  const [betrag, setBetrag] = useState('')
  const [bemerkung, setBemerkung] = useState('')
  const [fehler, setFehler] = useState(null)
  const [wirdGespeichert, setWirdGespeichert] = useState(false)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)

    const betragZahl = parseFloat(betrag.replace(',', '.'))
    if (isNaN(betragZahl) || betragZahl <= 0 || !gueltigAb) {
      setFehler('Bitte Monat und Betrag angeben.')
      return
    }

    setWirdGespeichert(true)
    try {
      await fixbetragErstellen({
        fixkostenId: posten.id,
        gueltigAb,
        betrag: betragZahl,
        bemerkung,
      })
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
          Neuer Betrag für {posten.name}
        </h3>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Gültig ab Monat</label>
          <input
            type="month"
            value={gueltigAb}
            onChange={(e) => setGueltigAb(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Neuer Betrag</label>
          <input
            type="text"
            inputMode="decimal"
            autoFocus
            value={betrag}
            onChange={(e) => setBetrag(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Bemerkung (optional)</label>
          <input
            type="text"
            value={bemerkung}
            onChange={(e) => setBemerkung(e.target.value)}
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
