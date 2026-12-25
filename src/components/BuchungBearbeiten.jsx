import { useState } from 'react'
import { buchungAktualisieren } from '../lib/buchungen'
import { betragLesen } from '../logik/format'

export function BuchungBearbeiten({ buchung, kategorien, onFertig, onAbbrechen }) {
  const [betrag, setBetrag] = useState(String(Math.abs(buchung.betrag)).replace('.', ','))
  const [kategorieId, setKategorieId] = useState(buchung.kategorie_id)
  const [datum, setDatum] = useState(buchung.datum)
  const [notiz, setNotiz] = useState(buchung.notiz || '')
  const [stichwoerterText, setStichwoerterText] = useState(
    (buchung.stichwoerter || []).join(', ')
  )
  const [fehler, setFehler] = useState(null)
  const [wirdGespeichert, setWirdGespeichert] = useState(false)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)

    const betragZahl = betragLesen(betrag)
    const kategorie = kategorien.find((k) => k.id === kategorieId)
    if (!kategorie || isNaN(betragZahl) || betragZahl <= 0) {
      setFehler('Bitte Betrag und Kategorie angeben.')
      return
    }

    const stichwoerter = stichwoerterText
      .split(',')
      .map((wort) => wort.trim())
      .filter(Boolean)

    setWirdGespeichert(true)
    try {
      await buchungAktualisieren(buchung.id, {
        betrag: betragZahl,
        kategorie,
        datum,
        notiz,
        stichwoerter,
      })
      onFertig()
    } catch (e) {
      setFehler(e.message)
    } finally {
      setWirdGespeichert(false)
    }
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/30 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-3 rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-slate-900">Buchung bearbeiten</h3>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Betrag</label>
          <input
            type="text"
            inputMode="decimal"
            value={betrag}
            onChange={(e) => setBetrag(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Kategorie</label>
          <select
            value={kategorieId}
            onChange={(e) => setKategorieId(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          >
            {kategorien.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Datum</label>
          <input
            type="date"
            value={datum}
            onChange={(e) => setDatum(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Stichwörter</label>
          <input
            type="text"
            value={stichwoerterText}
            onChange={(e) => setStichwoerterText(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Notiz</label>
          <input
            type="text"
            value={notiz}
            onChange={(e) => setNotiz(e.target.value)}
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
