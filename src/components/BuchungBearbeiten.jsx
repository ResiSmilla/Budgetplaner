import { useState } from 'react'
import { buchungAktualisieren } from '../lib/buchungen'
import { betragLesen } from '../logik/format'

export function BuchungBearbeiten({ buchung, kategorien, onFertig, onAbbrechen, onLoeschen }) {
  const [betrag, setBetrag] = useState(String(Math.abs(buchung.betrag)).replace('.', ','))
  const [kategorieId, setKategorieId] = useState(buchung.kategorie_id)
  const [datum, setDatum] = useState(buchung.datum)
  const [notiz, setNotiz] = useState(buchung.notiz || '')
  const [stichwoerterText, setStichwoerterText] = useState((buchung.stichwoerter || []).join(', '))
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
    <div className="schleier">
      <form onSubmit={handleSubmit} className="dialog">
        <h3 className="text-base font-semibold text-tinte">Buchung bearbeiten</h3>

        <div>
          <label className="mb-1 block text-xs text-leise">Betrag</label>
          <input
            type="text"
            inputMode="decimal"
            value={betrag}
            onChange={(e) => setBetrag(e.target.value)}
            className="feld"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-leise">Kategorie</label>
          <select
            value={kategorieId}
            onChange={(e) => setKategorieId(e.target.value)}
            className="feld"
          >
            {kategorien.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-leise">Datum</label>
          <input
            type="date"
            value={datum}
            onChange={(e) => setDatum(e.target.value)}
            className="feld"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-leise">Stichwörter</label>
          <input
            type="text"
            value={stichwoerterText}
            onChange={(e) => setStichwoerterText(e.target.value)}
            className="feld"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-leise">Notiz</label>
          <input
            type="text"
            value={notiz}
            onChange={(e) => setNotiz(e.target.value)}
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
        <button
          type="button"
          onClick={() => onLoeschen(buchung.id)}
          className="min-h-11 w-full font-medium text-bordeaux"
        >
          Buchung löschen
        </button>
      </form>
    </div>
  )
}
