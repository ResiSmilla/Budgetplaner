import { useState } from 'react'
import { fixbetragAktualisieren, fixbetragErstellen, fixbetragLoeschen } from '../lib/fixkosten'
import { betragLesen, formatBetrag, formatMonatKurz, monatAlsIso } from '../logik/format'
import { Dialog, Feld, FELD } from './Dialog'

const LEER = { id: null, gueltigAb: monatAlsIso(), betrag: '', bemerkung: '' }

// Ab einem Monat gültiger neuer Betrag (z. B. Mieterhöhung, neue
// Finanzierungsrate). Zeigt auch alle schon hinterlegten Beträge, damit sich
// ein Eintrag verschieben lässt, etwa bei einer Bauverzögerung.
export function FixbetragBearbeiten({ posten, onFertig, onAbbrechen }) {
  const [eingabe, setEingabe] = useState(LEER)
  const eintraege = [...posten.fixbetraege].sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab))
  // Nur Rückzahlungen lassen sich mit 0 € aussetzen.
  const istSchuld = posten.gesamtbetrag != null
  const setzen = (feld) => (e) => setEingabe({ ...eingabe, [feld]: e.target.value })

  async function speichern() {
    const betrag = betragLesen(eingabe.betrag)
    const gueltig = istSchuld ? betrag >= 0 : betrag > 0
    if (!gueltig || !eingabe.gueltigAb) throw new Error('Bitte Monat und Betrag angeben.')
    if (eingabe.id) await fixbetragAktualisieren(eingabe.id, { ...eingabe, betrag })
    else await fixbetragErstellen({ ...eingabe, fixkostenId: posten.id, betrag })
    onFertig()
  }

  async function loeschen(eintrag) {
    if (
      !window.confirm(
        `Betrag ${formatBetrag(eintrag.betrag)} ab ${formatMonatKurz(eintrag.gueltig_ab)} löschen?`
      )
    )
      return
    try {
      await fixbetragLoeschen(eintrag.id)
      onFertig()
    } catch (e) {
      window.alert(e.message)
    }
  }

  return (
    <Dialog
      titel={eingabe.id ? `Betrag ändern: ${posten.name}` : `Neuer Betrag für ${posten.name}`}
      hinweis={
        istSchuld
          ? 'Rate aussetzen: 0 eintragen. Danach für den Monat, in dem es weitergeht, wieder die Rate eintragen, sonst bleibt es bei 0.'
          : undefined
      }
      onSpeichern={speichern}
      onAbbrechen={onAbbrechen}
    >
      <Feld label="Gültig ab Monat">
        <input
          type="month"
          value={eingabe.gueltigAb}
          onChange={setzen('gueltigAb')}
          className={FELD}
        />
      </Feld>
      <Feld label="Neuer Betrag">
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          value={eingabe.betrag}
          onChange={setzen('betrag')}
          className={FELD}
        />
      </Feld>
      <Feld label="Bemerkung (optional)">
        <input
          type="text"
          value={eingabe.bemerkung}
          onChange={setzen('bemerkung')}
          className={FELD}
        />
      </Feld>

      {eintraege.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-slate-600">Schon eingetragen</p>
          <ul className="divide-y divide-slate-200 rounded-md border border-slate-200 text-sm">
            {eintraege.map((eintrag) => (
              <li
                key={eintrag.id}
                className={`flex flex-wrap items-center justify-between gap-x-3 px-3 py-2 ${
                  eintrag.id === eingabe.id ? 'bg-slate-100' : ''
                }`}
              >
                <span className="text-slate-900">
                  ab {formatMonatKurz(eintrag.gueltig_ab)}: {formatBetrag(eintrag.betrag)}
                  {Number(eintrag.betrag) === 0 && ' (Pause)'}
                </span>
                <span className="flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setEingabe({
                        id: eintrag.id,
                        gueltigAb: eintrag.gueltig_ab,
                        betrag: String(eintrag.betrag).replace('.', ','),
                        bemerkung: eintrag.bemerkung ?? '',
                      })
                    }
                    className="text-slate-600 underline"
                  >
                    ändern
                  </button>
                  {eintraege.length > 1 && (
                    <button
                      type="button"
                      onClick={() => loeschen(eintrag)}
                      className="text-red-700 underline"
                    >
                      löschen
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  )
}
