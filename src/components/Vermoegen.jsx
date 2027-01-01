import { useCallback, useEffect, useState } from 'react'
import { vermoegenLaden, vermoegenLoeschen, vermoegenSpeichern } from '../lib/auswertung'
import { vermoegensstand } from '../logik/auswertung'
import { ruecklagenBestand } from '../logik/budget'
import {
  betragLesen,
  formatBetrag,
  formatMonatKurz,
  heuteAlsIso,
  monatAlsIso,
} from '../logik/format'
import { Dialog, FELD, Feld } from './Dialog'

const summe = (liste, wert) => liste.reduce((s, x) => s + wert(x), 0)

// Depots und andere Werte trägt die Nutzerin von Hand ein (keine Kursabfrage,
// Abschnitt 9). Die Töpfe kommen aus der laufenden Rechnung dazu.
export function Vermoegen() {
  const [daten, setDaten] = useState(null)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)
  // null oder { position } (leer: neue Position)
  const [dialog, setDialog] = useState(null)
  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    vermoegenLaden()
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

  if (fehler)
    return (
      <p role="alert" className="text-sm text-bordeaux">
        {fehler}
      </p>
    )
  if (!daten) return <p className="text-sm text-leise">Wird geladen …</p>

  const positionen = vermoegensstand(daten.eintraege)
  const toepfe = daten.toepfe.map((topf) => ({
    ...topf,
    bestand: ruecklagenBestand({
      topf,
      heute: heuteAlsIso(),
      buchungen: daten.topfBuchungen[topf.id] ?? [],
    }),
  }))
  const depotSumme = summe(positionen, (p) => p.wert)
  const topfSumme = summe(toepfe, (t) => t.bestand)

  return (
    <div className="max-w-md space-y-6">
      <section className="rounded-lg bg-karte px-4 py-3 text-sm">
        <div className="text-leise">Depots und Töpfe zusammen</div>
        <div className="text-xl font-semibold text-tinte">
          {formatBetrag(depotSumme + topfSumme)}
        </div>
        <p className="mt-1 text-leise">
          Dein Girokonto ist nicht dabei, außer du legst es unten als eigene Position an.
        </p>
      </section>

      <section>
        <Ueberschrift titel="Depots und andere Werte" wert={depotSumme} />
        <ul className="divide-y divide-linie rounded-lg bg-karte text-sm">
          {positionen.map((p) => (
            <li key={p.position} className="flex items-start justify-between gap-3 px-4 py-3">
              <div>
                <div className="text-tinte">{p.position}</div>
                <div className="text-xs text-leise">
                  Stand {formatMonatKurz(p.monat)}
                  {p.veraenderung != null &&
                    ` · ${p.veraenderung >= 0 ? '+' : ''}${formatBetrag(p.veraenderung)} seit ${formatMonatKurz(p.davorMonat)}`}
                </div>
              </div>
              <button
                onClick={() => setDialog(p)}
                aria-label={`Wert ändern: ${p.position}`}
                className="shrink-0 rounded py-1 font-medium text-tinte underline tabular-nums"
              >
                {formatBetrag(p.wert)}
              </button>
            </li>
          ))}
          <li className="px-4 py-1">
            <button
              onClick={() => setDialog({ position: '', verlauf: [] })}
              className="min-h-11 text-leise underline"
            >
              + Neue Position
            </button>
          </li>
        </ul>
      </section>

      <section>
        <Ueberschrift titel="Rücklagentöpfe" wert={topfSumme} />
        <ul className="divide-y divide-linie rounded-lg bg-karte text-sm">
          {toepfe.map((t) => (
            <li key={t.id} className="flex justify-between gap-3 px-4 py-3">
              <span className="text-tinte">{t.name}</span>
              <span className="shrink-0 text-tinte tabular-nums">{formatBetrag(t.bestand)}</span>
            </li>
          ))}
        </ul>
      </section>

      {dialog && (
        <WertEintragen
          position={dialog}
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

function Ueberschrift({ titel, wert }) {
  return (
    <div className="mb-2 flex justify-between text-sm font-semibold text-tinte">
      <h3>{titel}</h3>
      <span className="tabular-nums">{formatBetrag(wert)}</span>
    </div>
  )
}

function WertEintragen({ position, onFertig, onAbbrechen }) {
  const istNeu = !position.position
  const [name, setName] = useState(position.position)
  const [monat, setMonat] = useState(monatAlsIso())
  const [wert, setWert] = useState('')

  async function speichern() {
    const zahl = betragLesen(wert)
    if (!name.trim() || !monat || isNaN(zahl))
      throw new Error('Bitte Name, Monat und Wert angeben.')
    await vermoegenSpeichern({ position: name.trim(), monat, wert: zahl })
    onFertig()
  }
  async function loeschen(eintrag) {
    if (!window.confirm(`Wert für ${formatMonatKurz(eintrag.monat)} löschen?`)) return
    try {
      await vermoegenLoeschen(eintrag.id)
      onFertig()
    } catch (e) {
      window.alert(e.message)
    }
  }

  return (
    <Dialog
      titel={istNeu ? 'Neue Position' : position.position}
      hinweis="Trag den Wert zum Beispiel einmal im Monat ein. Ein vorhandener Wert für denselben Monat wird überschrieben."
      onSpeichern={speichern}
      onAbbrechen={onAbbrechen}
    >
      {istNeu && (
        <Feld label="Name">
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={FELD}
          />
        </Feld>
      )}
      <Feld label="Monat">
        <input
          type="month"
          value={monat}
          onChange={(e) => setMonat(e.target.value)}
          className={FELD}
        />
      </Feld>
      <Feld label="Wert">
        <input
          type="text"
          inputMode="decimal"
          autoFocus={!istNeu}
          value={wert}
          onChange={(e) => setWert(e.target.value)}
          className={FELD}
        />
      </Feld>
      {position.verlauf.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-leise">Schon eingetragen</p>
          <ul className="divide-y divide-linie rounded-md border border-linie text-sm">
            {position.verlauf.map((e) => (
              <li key={e.id} className="flex justify-between gap-3 px-3 py-2 text-tinte">
                <span>
                  {formatMonatKurz(e.monat)}: {formatBetrag(e.wert)}
                </span>
                <button
                  type="button"
                  onClick={() => loeschen(e)}
                  className="text-bordeaux underline"
                >
                  löschen
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  )
}
