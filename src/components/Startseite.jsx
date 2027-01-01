import { useEffect, useState } from 'react'
import { buchungenJeRuecklage, summenJeKategorieDesMonats } from '../lib/buchungen'
import { budgetsDesMonatsLaden } from '../lib/budgets'
import { fixkostenAutomatischBuchen, fixkostenLaden } from '../lib/fixkosten'
import { kategorienLaden } from '../lib/kategorien'
import { ruecklagenLaden } from '../lib/ruecklagen'
import { bereicheImMonat, standAus } from '../logik/auswertung'
import { verbleibendeTage } from '../logik/budget'
import {
  formatBetrag,
  formatGanzeEuro,
  heuteAlsIso,
  monatAlsIso,
  monatsname,
} from '../logik/format'
import { Balken, Kopfzahl, Seitenkopf, Umschalter } from './Bausteine'
import { ExportHinweis } from './ExportHinweis'
import { Zeichen } from './Menue'

export const START_ANSICHT = { reiter: 'alltag', offen: null }

const nachName = (a, b) => a.name.localeCompare(b.name, 'de')

// Startseite: oben die wichtigsten Zahlen, darunter wahlweise die
// Alltagsbudgets oder alles Verplante nach Bereichen. Beträge stehen hier in
// ganzen Euro, die genauen stehen in der Kategorie und in der Planung.
//
// stand: gewählter Reiter und aufgeklappter Bereich. Liegt in App.jsx, damit
// beides nach einem Blick in eine Kategorie erhalten bleibt.
export function Startseite({
  stand,
  onStand,
  onKategorieWaehlen,
  onEinstellungen,
  onSicherungOeffnen,
}) {
  const [daten, setDaten] = useState(null)
  const [fehler, setFehler] = useState(null)
  const monat = monatAlsIso()

  useEffect(() => {
    let abgebrochen = false
    // Erst fällige Fixkosten buchen (läuft beim App-Start ohnehin, der Durchgang
    // wird geteilt), sonst fehlen sie am Monatsanfang.
    fixkostenAutomatischBuchen()
      .catch(() => {})
      .then(() =>
        Promise.all([
          kategorienLaden({ nurAktiv: false }),
          summenJeKategorieDesMonats(),
          budgetsDesMonatsLaden(monat),
          fixkostenLaden({ nurAktiv: true }),
          ruecklagenLaden(),
          buchungenJeRuecklage(),
        ])
      )
      .then(([kategorien, summen, budgets, positionen, toepfe, topfBuchungen]) => {
        if (abgebrochen) return
        setDaten({ kategorien, budgets, positionen, toepfe, topfBuchungen, ...summen })
      })
      .catch((e) => {
        if (!abgebrochen) setFehler(e.message)
      })
    return () => {
      abgebrochen = true
    }
  }, [monat])

  const alltag = (daten?.kategorien ?? [])
    .filter((k) => k.aktiv && k.art === 'variabel')
    .sort(nachName)
    .map((k) => ({
      ...k,
      vorgesehen: daten.budgets[k.id] ?? 0,
      bezahlt: daten.ausgabenJeKategorie[k.id] ?? 0,
    }))
  const bereiche = daten ? bereicheImMonat({ ...daten, heute: heuteAlsIso() }) : []
  const imAlltag = stand.reiter === 'alltag'

  return (
    <>
      <Seitenkopf
        titel={monatsname(monat)}
        rechts={
          <button
            onClick={onEinstellungen}
            aria-label="Einstellungen"
            className="-mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center text-haupt"
          >
            <Zeichen pfad="M4 7h16M4 12h16M4 17h16" staerke={2} />
          </button>
        }
      >
        {daten &&
          (imAlltag ? (
            <KopfAlltag stand={standAus(alltag)} />
          ) : (
            <KopfBereiche stand={standAus(bereiche.flatMap((b) => b.posten))} />
          ))}
      </Seitenkopf>

      <div className="mx-auto max-w-md space-y-4 px-5 py-4">
        <Umschalter
          auswahl={{ alltag: 'Alltag', bereiche: 'Alle Bereiche' }}
          wert={stand.reiter}
          onWechsel={(reiter) => onStand({ ...stand, reiter })}
        />

        {fehler && (
          <p role="alert" className="text-bordeaux">
            {fehler}
          </p>
        )}
        {!daten && !fehler && <p className="text-leise">Wird geladen …</p>}

        {daten && imAlltag && (
          <div className="rounded-lg bg-karte px-4.5 py-1.5">
            {alltag.map((k) => (
              <button
                key={k.id}
                onClick={() => onKategorieWaehlen(k)}
                className="block w-full py-2.5 text-left"
              >
                <Zeile {...k} />
              </button>
            ))}
            {alltag.length === 0 && (
              <p className="py-3 text-leise">
                Noch keine Kategorien. Lege sie oben rechts in den Einstellungen an.
              </p>
            )}
          </div>
        )}

        {daten && !imAlltag && (
          <>
            <div className="rounded-lg bg-karte px-4.5 py-1.5">
              {bereiche.map((b) => {
                const offen = stand.offen === b.name
                return (
                  <div key={b.name}>
                    <button
                      onClick={() => onStand({ ...stand, offen: offen ? null : b.name })}
                      aria-expanded={offen}
                      className="block w-full py-2.5 text-left"
                    >
                      <Zeile {...b} />
                    </button>
                    {offen && <Posten bereich={b} />}
                  </div>
                )
              })}
            </div>
          </>
        )}

        <ExportHinweis onOeffnen={onSicherungOeffnen} />
      </div>
    </>
  )
}

function KopfAlltag({ stand }) {
  const drueber = stand.rest < 0
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Kopfzahl
          name={drueber ? 'Drüber' : 'Noch übrig'}
          wert={formatGanzeEuro(Math.abs(stand.rest))}
          warnen={drueber}
        />
        <Kopfzahl
          name="Pro Tag"
          wert={formatGanzeEuro(Math.floor(Math.max(0, stand.rest) / verbleibendeTage()))}
        />
      </div>
      <Balken wert={stand.bezahlt} von={stand.vorgesehen} dick />
      <p className="text-sm text-leise">
        {formatGanzeEuro(stand.bezahlt)} von {formatGanzeEuro(stand.vorgesehen)} Alltagsbudget
        ausgegeben
      </p>
    </>
  )
}

function KopfBereiche({ stand }) {
  const drueber = stand.rest < 0
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Kopfzahl name="Schon bezahlt" wert={formatGanzeEuro(stand.bezahlt)} />
        <Kopfzahl
          name={drueber ? 'Drüber' : 'Noch offen'}
          wert={formatGanzeEuro(Math.abs(stand.rest))}
          warnen={drueber}
        />
      </div>
      <Balken wert={stand.bezahlt} von={stand.vorgesehen} dick />
      <p className="text-sm text-leise">
        {formatGanzeEuro(stand.bezahlt)} von {formatGanzeEuro(stand.vorgesehen)} verplant bzw.
        bezahlt
      </p>
    </>
  )
}

function Zeile({ name, bezahlt, vorgesehen }) {
  const rest = Math.round(vorgesehen - bezahlt)
  return (
    <span className="block space-y-1.5">
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 font-medium break-words">{name}</span>
        <span className={`shrink-0 font-semibold tabular-nums ${rest < 0 ? 'text-bordeaux' : ''}`}>
          {formatGanzeEuro(Math.abs(rest))} {rest < 0 ? 'drüber' : 'übrig'}
        </span>
      </span>
      <Balken wert={rest < 0 ? bezahlt : Math.min(bezahlt, vorgesehen)} von={vorgesehen} />
    </span>
  )
}

// Bei Töpfen zählt die Zuführung. Was daraus bezahlt wurde, steht als Hinweis.
function Posten({ bereich }) {
  return (
    <ul className="mt-0.5 mb-2.5 space-y-1.5 rounded-md bg-grund px-3.5 py-2.5 text-sm">
      {bereich.posten.map((p) => (
        <li key={p.id} className="flex justify-between gap-3">
          <span className="min-w-0 break-words">{p.name}</span>
          <span className="shrink-0 text-leise tabular-nums">
            {formatGanzeEuro(p.bezahlt)} von {formatGanzeEuro(p.vorgesehen)}
          </span>
        </li>
      ))}
      {bereich.posten
        .filter((p) => p.ausTopf > 0)
        .map((p) => (
          <li key={`${p.id}-topf`} className="text-leise">
            {formatBetrag(p.ausTopf)} aus dem {p.name} bezahlt
          </li>
        ))}
    </ul>
  )
}
