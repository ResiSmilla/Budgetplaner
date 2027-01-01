import { useCallback, useEffect, useState } from 'react'
import { kategorienLaden } from '../lib/kategorien'
import {
  buchungenJeRuecklage,
  summeGezahltJeKategorie,
  summenJeKategorieDesMonats,
} from '../lib/buchungen'
import { budgetsLaden } from '../lib/budgets'
import {
  fixkostenAktualisieren,
  fixkostenAutomatischBuchen,
  fixkostenLaden,
  fixkostenLoeschen,
} from '../lib/fixkosten'
import { ruecklageLoeschen, ruecklagenLaden } from '../lib/ruecklagen'
import {
  budgetImMonat,
  faelligerBetrag,
  monatAusIndex,
  monatsIndex,
  monatsrechnung,
  ruecklagenBestand,
} from '../logik/budget'
import {
  formatBetrag,
  formatMonatKurz,
  heuteAlsIso,
  monatAlsIso,
  monatsname,
} from '../logik/format'
import { Kopfzahl, Seitenkopf } from './Bausteine'
import { BudgetBearbeiten } from './BudgetBearbeiten'
import { FixbetragBearbeiten } from './FixbetragBearbeiten'
import { FixkostenBearbeiten } from './FixkostenBearbeiten'
import { PositionsListe, TopfListe } from './FixkostenRuecklagen'
import { RuecklageBearbeiten } from './RuecklageBearbeiten'
import { SonderzahlungErfassen } from './SonderzahlungErfassen'

// So weit voraus lässt sich planen, wie die Prognose mindestens reicht.
const MONATE_VORAUS = 36

const nachName = (a, b) => a.name.localeCompare(b.name, 'de')

export const PLANUNG_START = { monat: null, offen: {} }

// Bildschirme 3 und 4 (Abschnitt 7) auf einer Seite, auf Wunsch der Nutzerin:
// Vorher musste sie beim Anpassen ständig zwischen "Fixkosten" und "Planung"
// wechseln. Oben steht immer, was im gewählten Monat übrig bleibt.
//
// stand: gewählter Monat und aufgeklappte Bereiche. Liegt in App.jsx, damit
// beides nach einem Blick in die Buchungen eines Topfs erhalten bleibt.
export function Planung({ stand, onStand, onRuecklageWaehlen, onKategorieWaehlen }) {
  const [daten, setDaten] = useState(null)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)
  // Offenes Formular: { art, ziel }
  const [dialog, setDialog] = useState(null)

  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    const planKategorien = kategorienLaden({ nurAktiv: false, arten: ['fix', 'sparen'] })
    Promise.all([
      kategorienLaden({ arten: ['variabel', 'einnahme'] }),
      planKategorien,
      budgetsLaden(),
      fixkostenLaden({ nurAktiv: false }),
      ruecklagenLaden(),
      summenJeKategorieDesMonats(),
      planKategorien.then((liste) => summeGezahltJeKategorie(liste.map((k) => k.id))),
      buchungenJeRuecklage(),
    ])
      .then(
        ([aktive, planListe, budgets, positionen, toepfe, summen, geleistet, topfBuchungen]) => {
          if (abgebrochen) return
          setFehler(null)
          setDaten({
            variable: aktive.filter((k) => k.art === 'variabel').sort(nachName),
            einnahmeKategorien: aktive.filter((k) => k.art === 'einnahme').sort(nachName),
            planKategorien: planListe.filter((k) => k.aktiv),
            budgets,
            positionen,
            toepfe,
            einnahmenJeKategorie: summen.einnahmenJeKategorie,
            geleistet,
            topfBuchungen,
          })
        }
      )
      .catch((e) => {
        if (!abgebrochen) setFehler(e.message)
      })
    return () => {
      abgebrochen = true
    }
  }, [version])

  const heute = monatAlsIso()
  const monat = stand.monat && stand.monat > heute ? stand.monat : heute
  const versatz = monatsIndex(monat) - monatsIndex(heute)
  const monatWechseln = (schritt) =>
    onStand({ ...stand, monat: monatAusIndex(monatsIndex(monat) + schritt) })
  const umschalten = (bereich) =>
    onStand({ ...stand, offen: { ...stand.offen, [bereich]: !stand.offen[bereich] } })

  const schliessen = () => setDialog(null)
  const fertig = () => {
    setDialog(null)
    // Ist das eingetragene Datum schon erreicht, gleich buchen.
    fixkostenAutomatischBuchen()
      .catch(() => {})
      .then(neuLaden)
  }

  // Fehler als Dialog, weil die Meldung oben auf der Seite beim Scrollen in den
  // Listen nicht im Blick ist.
  async function ausfuehren(aufgabe) {
    try {
      await aufgabe()
      neuLaden()
    } catch (e) {
      window.alert(e.message)
    }
  }

  function positionLoeschen(posten) {
    const betraege = [...posten.fixbetraege]
      .sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab))
      .map((b) => `ab ${formatMonatKurz(b.gueltig_ab)}: ${formatBetrag(Number(b.betrag))}`)
    const frage = [
      `${posten.aktiv ? 'Aktive' : 'Deaktivierte'} Position „${posten.name}“ endgültig löschen?`,
      betraege.join('\n'),
      'Bereits erfasste Buchungen bleiben erhalten.',
    ]
    if (!window.confirm(frage.filter(Boolean).join('\n\n'))) return
    ausfuehren(() => fixkostenLoeschen(posten.id))
  }

  function topfLoeschen(topf) {
    const zufuehrung = formatBetrag(Number(topf.monatliche_zufuehrung))
    if (
      !window.confirm(
        `Topf „${topf.name}“ endgültig löschen?\n\nDie monatliche Zuführung von ${zufuehrung} fällt weg.`
      )
    )
      return
    ausfuehren(() => ruecklageLoeschen(topf.id))
  }

  if (!daten) {
    return (
      <>
        <Seitenkopf titel="Planung" />
        <div className="seite">
          {fehler ? (
            <p role="alert" className="text-bordeaux">
              {fehler}
            </p>
          ) : (
            <p className="text-leise">Wird geladen …</p>
          )}
        </div>
      </>
    )
  }

  const summen = monatsrechnung({ ...daten, monat, istLaufenderMonat: versatz === 0 })
  const nachArt = (art) => daten.positionen.filter((p) => p.kategorien?.art === art)
  const gruppen = [
    ...new Set(
      [...daten.variable, ...daten.planKategorien, ...daten.toepfe]
        .map((x) => x.gruppe)
        .filter(Boolean)
    ),
  ].sort((a, b) => a.localeCompare(b, 'de'))
  const bestandVon = (topf) =>
    ruecklagenBestand({ topf, heute: heuteAlsIso(), buchungen: daten.topfBuchungen[topf.id] ?? [] })

  const positionsListe = (art) => (
    <PositionsListe
      positionen={nachArt(art)}
      monat={monat}
      betragVon={(posten) => faelligerBetrag(posten, monat)}
      geleistetJeKategorie={daten.geleistet}
      onBetrag={(ziel) => setDialog({ art: 'betrag', ziel })}
      onSonderzahlung={(ziel) => setDialog({ art: 'sonderzahlung', ziel })}
      onBearbeiten={(ziel) =>
        setDialog({ art: art === 'einnahme' ? 'einnahme' : 'position', ziel })
      }
      onAktivieren={(p) => ausfuehren(() => fixkostenAktualisieren(p.id, { aktiv: true }))}
      onLoeschen={positionLoeschen}
      onBuchungen={
        art === 'einnahme'
          ? (p) => onKategorieWaehlen(daten.einnahmeKategorien.find((k) => k.id === p.kategorie_id))
          : undefined
      }
    />
  )
  // Einnahmen ohne festen Betrag, etwa "Sonstige Einnahmen".
  const geplanteEinnahmen = new Set(nachArt('einnahme').map((p) => p.kategorie_id))
  const weitereEinnahmen = daten.einnahmeKategorien.filter((k) => !geplanteEinnahmen.has(k.id))

  return (
    <>
      {/* Bleibt beim Scrollen stehen, damit das Ergebnis immer sichtbar ist. */}
      <Seitenkopf
        titel="Planung"
        fest
        rechts={
          <div className="-mr-2.5 flex shrink-0 items-center">
            <MonatsKnopf
              name="Vorheriger Monat"
              zeichen="‹"
              gesperrt={versatz <= 0}
              onKlick={() => monatWechseln(-1)}
            />
            <span aria-live="polite" className="min-w-22 text-center font-medium">
              {monatsname(monat).slice(0, 3)} {monat.slice(0, 4)}
            </span>
            <MonatsKnopf
              name="Nächster Monat"
              zeichen="›"
              gesperrt={versatz >= MONATE_VORAUS}
              onKlick={() => monatWechseln(1)}
            />
          </div>
        }
      >
        <Kopfzahl
          name="Verbleibendes Geld"
          wert={
            <span className={summen.rest < 0 ? 'text-bordeaux' : 'text-gut'}>
              {formatBetrag(summen.rest)}
            </span>
          }
        />
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-leise">Einkommen</dt>
            <dd className="font-semibold tabular-nums">{formatBetrag(summen.einkommen)}</dd>
          </div>
          <div>
            <dt className="text-leise">Verplant</dt>
            <dd className="font-semibold tabular-nums">{formatBetrag(summen.verplant)}</dd>
          </div>
        </dl>
      </Seitenkopf>

      <div className="seite">
        {fehler && (
          <p role="alert" className="mb-3 text-bordeaux">
            {fehler}
          </p>
        )}
        <div className="divide-y divide-linie rounded-lg bg-karte">
          <Bereich
            titel="Einnahmen"
            summe={summen.einkommen}
            offen={stand.offen.einnahmen}
            onUmschalten={() => umschalten('einnahmen')}
            onNeu={() => setDialog({ art: 'einnahme', ziel: null })}
          >
            {positionsListe('einnahme')}
            {weitereEinnahmen.length > 0 && (
              <ul className="divide-y divide-linie border-t border-linie">
                {weitereEinnahmen.map((k) => (
                  <li key={k.id} className="py-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <span className="py-1 text-tinte">{k.name}</span>
                      <span className="shrink-0 py-1 font-medium text-tinte tabular-nums">
                        {formatBetrag(versatz === 0 ? (daten.einnahmenJeKategorie[k.id] ?? 0) : 0)}
                      </span>
                    </div>
                    <p className="text-xs text-leise">
                      ohne festen Betrag, zählt, sobald du über + etwas buchst
                    </p>
                    <button
                      onClick={() => onKategorieWaehlen(k)}
                      className="mt-1 py-1 text-xs text-leise underline"
                    >
                      Buchungen
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Bereich>

          <Bereich
            titel="Budgets"
            summe={summen.budgets}
            offen={stand.offen.budgets}
            onUmschalten={() => umschalten('budgets')}
          >
            <ul className="divide-y divide-linie border-t border-linie">
              {daten.variable.map((kategorie) => {
                const betrag = budgetImMonat(daten.budgets, kategorie.id, monat)
                return (
                  <li
                    key={kategorie.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span className="text-tinte">{kategorie.name}</span>
                    <button
                      onClick={() => setDialog({ art: 'budget', ziel: kategorie })}
                      className="shrink-0 rounded py-1 font-medium text-tinte underline tabular-nums"
                      aria-label={`Budget ändern: ${kategorie.name}`}
                    >
                      {betrag != null ? formatBetrag(betrag) : 'festlegen'}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Bereich>

          <Bereich
            titel="Fixkosten"
            summe={summen.fixkosten}
            offen={stand.offen.fix}
            onUmschalten={() => umschalten('fix')}
            onNeu={() => setDialog({ art: 'position', ziel: null })}
          >
            {positionsListe('fix')}
          </Bereich>

          <Bereich
            titel="Sparraten"
            summe={summen.sparraten}
            offen={stand.offen.sparen}
            onUmschalten={() => umschalten('sparen')}
            onNeu={() => setDialog({ art: 'position', ziel: null })}
          >
            {positionsListe('sparen')}
          </Bereich>

          <Bereich
            titel="Rücklagentöpfe"
            summe={summen.ruecklagen}
            offen={stand.offen.toepfe}
            onUmschalten={() => umschalten('toepfe')}
            onNeu={() => setDialog({ art: 'topf', ziel: null })}
          >
            <TopfListe
              toepfe={daten.toepfe}
              bestandVon={bestandVon}
              onWaehlen={onRuecklageWaehlen}
              onBearbeiten={(ziel) => setDialog({ art: 'topf', ziel })}
              onLoeschen={topfLoeschen}
            />
          </Bereich>
        </div>

        {dialog?.art === 'budget' && (
          <BudgetBearbeiten
            kategorie={dialog.ziel}
            monat={monat}
            aktuellesBudget={budgetImMonat(daten.budgets, dialog.ziel.id, monat)}
            onFertig={fertig}
            onAbbrechen={schliessen}
          />
        )}
        {dialog?.art === 'betrag' && (
          <FixbetragBearbeiten
            posten={dialog.ziel}
            startMonat={monat}
            onFertig={fertig}
            onAbbrechen={schliessen}
          />
        )}
        {(dialog?.art === 'position' || dialog?.art === 'einnahme') && (
          <FixkostenBearbeiten
            posten={dialog.ziel}
            istEinnahme={dialog.art === 'einnahme'}
            kategorien={dialog.art === 'einnahme' ? daten.einnahmeKategorien : daten.planKategorien}
            positionen={daten.positionen}
            gezahltJeKategorie={daten.geleistet}
            onFertig={fertig}
            onAbbrechen={schliessen}
          />
        )}
        {dialog?.art === 'sonderzahlung' && (
          <SonderzahlungErfassen posten={dialog.ziel} onFertig={fertig} onAbbrechen={schliessen} />
        )}
        {dialog?.art === 'topf' && (
          <RuecklageBearbeiten
            topf={dialog.ziel}
            gruppen={gruppen}
            bestand={dialog.ziel ? bestandVon(dialog.ziel) : null}
            onFertig={fertig}
            onAbbrechen={schliessen}
          />
        )}
      </div>
    </>
  )
}

function MonatsKnopf({ name, zeichen, gesperrt, onKlick }) {
  return (
    <button
      onClick={onKlick}
      disabled={gesperrt}
      aria-label={name}
      className="h-11 w-11 text-2xl text-haupt disabled:opacity-30"
    >
      {zeichen}
    </button>
  )
}

function Bereich({ titel, summe, offen, onUmschalten, onNeu, children }) {
  return (
    <section className="px-4">
      <h3>
        <button
          onClick={onUmschalten}
          aria-expanded={!!offen}
          className="flex w-full items-center gap-2 py-4 text-left font-medium text-tinte"
        >
          <span aria-hidden="true" className={`transition-transform ${offen ? 'rotate-90' : ''}`}>
            ›
          </span>
          {titel}
          <span className="ml-auto tabular-nums">{formatBetrag(summe)}</span>
        </button>
      </h3>
      {offen && (
        <div className="pb-3">
          {children}
          {onNeu && (
            <button onClick={onNeu} className="mt-2 py-1 text-sm text-leise underline">
              + Neu
            </button>
          )}
        </div>
      )}
    </section>
  )
}
