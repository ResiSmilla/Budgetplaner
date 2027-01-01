import { useEffect, useState } from 'react'
import { buchungAktualisieren } from '../lib/buchungen'
import { ruecklagenLaden } from '../lib/ruecklagen'
import { betragLesen } from '../logik/format'

// Bewusst einfacher als BuchungBearbeiten: eine gegen einen Rücklagentopf
// gebuchte Ausgabe lässt sich hier in einen anderen Topf verschieben, aber
// nicht auf eine Kategorie umhängen.
export function RuecklagenBuchungBearbeiten({
  buchung,
  ruecklage,
  onFertig,
  onAbbrechen,
  onLoeschen,
}) {
  const [betrag, setBetrag] = useState(String(Math.abs(buchung.betrag)).replace('.', ','))
  const [datum, setDatum] = useState(buchung.datum)
  const [notiz, setNotiz] = useState(buchung.notiz || '')
  const [stichwoerterText, setStichwoerterText] = useState((buchung.stichwoerter || []).join(', '))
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
    <div className="schleier">
      <form onSubmit={handleSubmit} className="dialog">
        <h3 className="text-base font-semibold text-tinte">Buchung bearbeiten</h3>

        <div>
          <label htmlFor="buchung-topf" className="mb-1 block text-xs text-leise">
            Topf
          </label>
          <select
            id="buchung-topf"
            value={topfId}
            onChange={(e) => setTopfId(e.target.value)}
            className="feld"
          >
            {toepfe.map((topf) => (
              <option key={topf.id} value={topf.id}>
                {topf.name}
              </option>
            ))}
          </select>
        </div>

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
