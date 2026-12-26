import { useEffect, useState } from 'react'
import { buchungAktualisieren } from '../lib/buchungen'
import { ruecklagenLaden } from '../lib/ruecklagen'
import { betragLesen } from '../logik/format'

// Bewusst einfacher als BuchungBearbeiten: eine gegen einen Rücklagentopf
// gebuchte Ausgabe lässt sich hier in einen anderen Topf verschieben, aber
// nicht auf eine Kategorie umhängen.
export function RuecklagenBuchungBearbeiten({ buchung, ruecklage, onFertig, onAbbrechen }) {
  const [betrag, setBetrag] = useState(String(Math.abs(buchung.betrag)).replace('.', ','))
  const [datum, setDatum] = useState(buchung.datum)
  const [notiz, setNotiz] = useState(buchung.notiz || '')
  const [stichwoerterText, setStichwoerterText] = useState(
    (buchung.stichwoerter || []).join(', ')
  )
  const [toepfe, setToepfe] = useState([ruecklage])
  const [topfId, setTopfId] = useState(ruecklage.id)
  const [fehler, setFehler] = useState(null)
  const [wirdGespeichert, setWirdGespeichert] = useState(false)

  useEffect(() => {
    let abgebrochen = false
    ruecklagenLaden()
      .then((daten) => {
        if (!abgebrochen) setToepfe(daten)
      })
      .catch((e) => {
        if (!abgebrochen) setFehler(e.message)
      })
    return () => {
      abgebrochen = true
    }
  }, [])

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)

    const betragZahl = betragLesen(betrag)
    if (isNaN(betragZahl) || betragZahl <= 0) {
      setFehler('Bitte einen gültigen Betrag angeben.')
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
        ruecklage: { id: topfId },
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
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/30 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-3 rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-slate-900">Buchung bearbeiten</h3>

        <div>
          <label htmlFor="buchung-topf" className="mb-1 block text-xs text-slate-600">
            Topf
          </label>
          <select
            id="buchung-topf"
            value={topfId}
            onChange={(e) => setTopfId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          >
            {toepfe.map((topf) => (
              <option key={topf.id} value={topf.id}>
                {topf.name}
              </option>
            ))}
          </select>
        </div>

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
