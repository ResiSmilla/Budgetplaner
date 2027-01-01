import { useState } from 'react'
import { buchungErstellen } from '../lib/buchungen'
import { betragLesen, heuteAlsIso } from '../logik/format'
import { Dialog, Feld, FELD } from './Dialog'

// Zahlung außer der Reihe auf eine Schuld. Mindert die Restschuld sofort.
export function SonderzahlungErfassen({ posten, onFertig, onAbbrechen }) {
  const [betrag, setBetrag] = useState('')
  const [datum, setDatum] = useState(heuteAlsIso())

  async function speichern() {
    const zahl = betragLesen(betrag)
    if (!(zahl > 0) || !datum) throw new Error('Bitte Betrag und Datum angeben.')
    await buchungErstellen({
      betrag: zahl,
      kategorie: { id: posten.kategorie_id, art: posten.kategorien.art },
      datum,
      notiz: 'Sonderzahlung',
    })
    onFertig()
  }

  return (
    <Dialog
      titel={`Sonderzahlung: ${posten.name}`}
      hinweis="Für Zahlungen zusätzlich zur monatlichen Rate."
      onSpeichern={speichern}
      onAbbrechen={onAbbrechen}
    >
      <Feld label="Betrag">
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          value={betrag}
          onChange={(e) => setBetrag(e.target.value)}
          className={FELD}
        />
      </Feld>
      <Feld label="Datum">
        <input
          type="date"
          value={datum}
          onChange={(e) => setDatum(e.target.value)}
          className={FELD}
        />
      </Feld>
    </Dialog>
  )
}
