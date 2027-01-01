import { useState } from 'react'
import { einmalzahlungSpeichern, startwertSpeichern } from '../lib/prognose'
import { betragLesen, monatAlsIso } from '../logik/format'
import { Dialog, Feld, FELD } from './Dialog'

export function StartwertBearbeiten({ onFertig, onAbbrechen }) {
  const [betrag, setBetrag] = useState('')

  async function speichern() {
    const zahl = betragLesen(betrag)
    if (isNaN(zahl)) throw new Error('Bitte einen gültigen Betrag angeben.')
    await startwertSpeichern(zahl)
    onFertig()
  }

  return (
    <Dialog
      titel="Startwert: Stand heute"
      hinweis="Girokonto plus Tagesgeld ohne festen Zweck. Ohne Rücklagentöpfe, ETFs und andere Anlagen. Am besten eintragen, nachdem die Rücklagen für diesen Monat überwiesen sind. Buchungen von heute gelten als schon enthalten."
      onSpeichern={speichern}
      onAbbrechen={onAbbrechen}
    >
      <Feld label="Frei verfügbares Geld">
        <input
          type="text"
          inputMode="text"
          autoFocus
          value={betrag}
          onChange={(e) => setBetrag(e.target.value)}
          className={FELD}
        />
      </Feld>
    </Dialog>
  )
}

export function EinmalzahlungBearbeiten({ zahlung, onFertig, onAbbrechen }) {
  const [bezeichnung, setBezeichnung] = useState(zahlung?.notiz ?? '')
  const [monat, setMonat] = useState(zahlung?.datum.slice(0, 7) ?? monatAlsIso())
  const [betrag, setBetrag] = useState(
    zahlung ? String(Math.abs(zahlung.betrag)).replace('.', ',') : ''
  )
  const [istEinnahme, setIstEinnahme] = useState(zahlung?.art === 'einnahme')

  async function speichern() {
    const zahl = betragLesen(betrag)
    if (!bezeichnung.trim() || !monat || !(zahl > 0)) {
      throw new Error('Bitte Bezeichnung, Monat und Betrag angeben.')
    }
    await einmalzahlungSpeichern({
      id: zahlung?.id,
      bezeichnung: bezeichnung.trim(),
      monat,
      betrag: zahl,
      istEinnahme,
    })
    onFertig()
  }

  return (
    <Dialog
      titel={zahlung ? 'Einmalzahlung ändern' : 'Neue Einmalzahlung'}
      hinweis="Nur den Teil eintragen, den du nicht aus einem Rücklagentopf bezahlst."
      onSpeichern={speichern}
      onAbbrechen={onAbbrechen}
    >
      <Feld label="Bezeichnung">
        <input
          type="text"
          autoFocus
          placeholder="z. B. Umzug"
          value={bezeichnung}
          onChange={(e) => setBezeichnung(e.target.value)}
          className={FELD}
        />
      </Feld>
      <Feld label="Monat">
        <input
          type="month"
          value={monat}
          onChange={(e) => setMonat(e.target.value)}
          className={FELD}
        />
      </Feld>
      <Feld label="Betrag">
        <input
          type="text"
          inputMode="decimal"
          value={betrag}
          onChange={(e) => setBetrag(e.target.value)}
          className={FELD}
        />
      </Feld>
      <Feld label="Art">
        <select
          value={istEinnahme ? 'einnahme' : 'ausgabe'}
          onChange={(e) => setIstEinnahme(e.target.value === 'einnahme')}
          className={FELD}
        >
          <option value="ausgabe">Ausgabe</option>
          <option value="einnahme">Einnahme</option>
        </select>
      </Feld>
    </Dialog>
  )
}
