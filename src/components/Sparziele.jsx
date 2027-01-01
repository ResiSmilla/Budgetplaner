import { useCallback, useEffect, useState } from 'react'
import { sparzielLoeschen, sparzielSpeichern, sparzieleLaden } from '../lib/auswertung'
import { zielFortschritt } from '../logik/auswertung'
import { ruecklagenBestand } from '../logik/budget'
import {
  betragLesen,
  formatBetrag,
  formatMonatKurz,
  heuteAlsIso,
  monatAlsIso,
} from '../logik/format'
import { Dialog, FELD, Feld } from './Dialog'

export function Sparziele() {
  const [daten, setDaten] = useState(null)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)
  // null, 'neu' oder ein vorhandenes Ziel
  const [dialog, setDialog] = useState(null)
  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    sparzieleLaden()
      .then((geladen) => {
        if (abgebrochen) return
        setFehler(null)
        setDaten(geladen)
      })
      .catch((e) => {
        if (!abgebrochen) setFehler(e.message)
      })
    return () => {
      abgebrochen = true
    }
  }, [version])

  async function loeschen(ziel) {
    if (!window.confirm(`Sparziel „${ziel.name}“ löschen?`)) return
    try {
      await sparzielLoeschen(ziel.id)
      neuLaden()
    } catch (e) {
      window.alert(e.message)
    }
  }

  if (fehler)
    return (
      <p role="alert" className="text-sm text-bordeaux">
        {fehler}
      </p>
    )
  if (!daten) return <p className="text-sm text-leise">Wird geladen …</p>

  const heute = monatAlsIso()
  return (
    <div className="max-w-md space-y-4">
      {daten.ziele.length === 0 && (
        <p className="text-sm text-leise">
          Noch kein Sparziel. Ein Ziel kann zu einem Rücklagentopf gehören, dann zählt die App den
          Fortschritt von selbst.
        </p>
      )}
      <ul className="space-y-3">
        {daten.ziele.map((ziel) => {
          const topf = daten.toepfe.find((t) => t.id === ziel.ruecklage_id)
          const stand = topf
            ? ruecklagenBestand({
                topf,
                heute: heuteAlsIso(),
                buchungen: daten.topfBuchungen[topf.id] ?? [],
              })
            : Number(ziel.stand ?? 0)
          const { rest, anteil, monate, proMonat } = zielFortschritt({ ...ziel, stand, heute })
          return (
            <li key={ziel.id} className="rounded-lg bg-karte px-4 py-3 text-sm">
              <div className="flex justify-between gap-3 font-medium text-tinte">
                <span>{ziel.name}</span>
                <span className="tabular-nums">{Math.floor(anteil)} %</span>
              </div>
              <div
                role="progressbar"
                aria-label={ziel.name}
                aria-valuenow={Math.floor(anteil)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="my-2 h-2 overflow-hidden rounded-full bg-spur"
              >
                <div className="h-full bg-balken" style={{ width: `${anteil}%` }} />
              </div>
              <p className="text-leise">
                {formatBetrag(stand)} von {formatBetrag(ziel.zielbetrag)}
                {topf && ` im Topf „${topf.name}“`}
              </p>
              <p className="text-leise">
                {rest === 0
                  ? 'Ziel erreicht 🎉'
                  : `Es fehlen ${formatBetrag(rest)}` +
                    (proMonat != null
                      ? `, das sind ${proMonat.toLocaleString('de-DE')} € im Monat bis ${formatMonatKurz(ziel.zieldatum.slice(0, 7))}.`
                      : monate != null
                        ? `. Der Zielmonat ${formatMonatKurz(ziel.zieldatum.slice(0, 7))} ist erreicht.`
                        : '.')}
              </p>
              <div className="mt-1 flex gap-4 text-xs">
                <button onClick={() => setDialog(ziel)} className="py-1 text-leise underline">
                  bearbeiten
                </button>
                <button onClick={() => loeschen(ziel)} className="py-1 text-bordeaux underline">
                  löschen
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      <button onClick={() => setDialog('neu')} className="knopf-neben">
        + Neues Sparziel
      </button>

      {dialog && (
        <ZielBearbeiten
          ziel={dialog === 'neu' ? null : dialog}
          toepfe={daten.toepfe}
          onFertig={() => {
            setDialog(null)
            neuLaden()
          }}
          onAbbrechen={() => setDialog(null)}
        />
      )}
    </div>
  )
}

const alsEingabe = (zahl) => String(zahl ?? '').replace('.', ',')

function ZielBearbeiten({ ziel, toepfe, onFertig, onAbbrechen }) {
  const [name, setName] = useState(ziel?.name ?? '')
  const [zielbetrag, setZielbetrag] = useState(alsEingabe(ziel?.zielbetrag))
  const [monat, setMonat] = useState(ziel?.zieldatum?.slice(0, 7) ?? '')
  const [topfId, setTopfId] = useState(ziel?.ruecklage_id ?? '')
  const [stand, setStand] = useState(alsEingabe(ziel?.stand))

  async function speichern() {
    const betrag = betragLesen(zielbetrag)
    if (!name.trim() || !(betrag > 0)) throw new Error('Bitte Name und Zielbetrag angeben.')
    const standZahl = topfId || !stand.trim() ? 0 : betragLesen(stand)
    if (isNaN(standZahl)) throw new Error('„Schon gespart“ ist kein gültiger Betrag.')
    await sparzielSpeichern(ziel?.id, {
      name: name.trim(),
      zielbetrag: betrag,
      zieldatum: monat ? `${monat}-01` : null,
      ruecklage_id: topfId || null,
      stand: standZahl,
    })
    onFertig()
  }

  return (
    <Dialog
      titel={ziel ? 'Sparziel bearbeiten' : 'Neues Sparziel'}
      onSpeichern={speichern}
      onAbbrechen={onAbbrechen}
    >
      <Feld label="Name">
        <input
          type="text"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={FELD}
        />
      </Feld>
      <Feld label="Zielbetrag">
        <input
          type="text"
          inputMode="decimal"
          value={zielbetrag}
          onChange={(e) => setZielbetrag(e.target.value)}
          className={FELD}
        />
      </Feld>
      <Feld label="Bis wann (optional)">
        <input
          type="month"
          value={monat}
          onChange={(e) => setMonat(e.target.value)}
          className={FELD}
        />
      </Feld>
      <Feld label="Gespart wird im Topf (optional)">
        <select value={topfId} onChange={(e) => setTopfId(e.target.value)} className={FELD}>
          <option value="">kein Topf, ich trage den Stand selbst ein</option>
          {toepfe.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Feld>
      {!topfId && (
        <Feld label="Schon gespart">
          <input
            type="text"
            inputMode="decimal"
            value={stand}
            onChange={(e) => setStand(e.target.value)}
            className={FELD}
          />
        </Feld>
      )}
    </Dialog>
  )
}
