import { Fragment, useCallback, useEffect, useState } from 'react'
import { buchungLoeschen } from '../lib/buchungen'
import { prognoseDatenLaden } from '../lib/prognose'
import { betragImMonat, naechsteAenderung } from '../logik/budget'
import { prognoseBerechnen } from '../logik/prognose'
import {
  formatBetrag,
  formatDatum,
  formatMonatKurz,
  monatAlsIso,
  monatsname,
} from '../logik/format'
import { FixbetragBearbeiten } from './FixbetragBearbeiten'
import { PrognoseDiagramm } from './PrognoseDiagramm'
import { EinkommenAnlegen, EinmalzahlungBearbeiten, StartwertBearbeiten } from './PrognoseFormulare'

const monatLang = (monat) => `${monatsname(monat)} ${monat.slice(0, 4)}`

// Bildschirm 5 (Abschnitt 7): Saldoverlauf, Monatstabelle mit Jahressummen und
// die Planwerte, die es nur für die Prognose gibt.
export default function Prognose({ onZurueck }) {
  const [daten, setDaten] = useState(null)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)
  const [dialog, setDialog] = useState(null) // { art, eintrag }

  useEffect(() => {
    let abgebrochen = false
    prognoseDatenLaden()
      .then((d) => {
        if (abgebrochen) return
        setDaten(d)
        setFehler(null)
      })
      .catch((e) => !abgebrochen && setFehler(e.message))
    return () => {
      abgebrochen = true
    }
  }, [version])

  const schliessen = useCallback(() => setDialog(null), [])
  const fertig = useCallback(() => {
    setDialog(null)
    setVersion((v) => v + 1)
  }, [])

  async function einmalzahlungLoeschen(zahlung) {
    if (!window.confirm(`„${zahlung.notiz}“ aus der Prognose löschen?`)) return
    try {
      await buchungLoeschen(zahlung.id)
      fertig()
    } catch (e) {
      setFehler(e.message)
    }
  }

  const einkommen = daten?.positionen.filter((p) => p.kategorien?.art === 'einnahme') ?? []
  const einnahmeKategorien = daten?.kategorien.filter((k) => k.art === 'einnahme') ?? []
  const bereit = daten?.konto && einkommen.length > 0
  const ergebnis = bereit ? prognoseBerechnen(daten) : null

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <button onClick={onZurueck} className="text-sm text-slate-600">
        ‹ Zurück
      </button>
      <h2 className="text-lg font-semibold text-slate-900">Prognose</h2>

      {fehler && <p className="text-sm text-red-700">{fehler}</p>}
      {!daten && !fehler && <p className="text-sm text-slate-600">Wird geladen …</p>}

      {daten && !bereit && (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          Für die Prognose fehlen noch {!daten.konto && 'der Startwert'}
          {!daten.konto && einkommen.length === 0 && ' und '}
          {einkommen.length === 0 && 'dein monatliches Einkommen'}. Trag das unten ein, dann
          erscheint hier die Kurve.
        </p>
      )}

      {ergebnis && <Ergebnis ergebnis={ergebnis} />}

      {daten && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Grundlagen</h3>
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-sm">
            <Zeile
              titel="Startwert"
              text={
                daten.konto
                  ? `${formatBetrag(daten.startsaldo)}, Stand ${formatDatum(daten.stichtag)}`
                  : 'Noch nicht eingetragen'
              }
              knopf={daten.konto ? 'aktualisieren' : 'eintragen'}
              onKlick={() => setDialog({ art: 'startwert' })}
            />
            {einkommen.map((p) => {
              const naechste = naechsteAenderung(p.fixbetraege, monatAlsIso())
              return (
                <Zeile
                  key={p.id}
                  titel={`Monatliches Einkommen: ${p.name}`}
                  text={
                    formatBetrag(betragImMonat(p.fixbetraege, monatAlsIso())) +
                    (naechste
                      ? `, ab ${formatMonatKurz(naechste.monat)}: ${formatBetrag(naechste.betrag)}`
                      : '')
                  }
                  knopf="ändern"
                  onKlick={() => setDialog({ art: 'betrag', eintrag: p })}
                />
              )
            })}
            {einkommen.length === 0 &&
              (einnahmeKategorien.length > 0 ? (
                <Zeile
                  titel="Monatliches Einkommen"
                  text="Noch nicht eingetragen"
                  knopf="eintragen"
                  onKlick={() => setDialog({ art: 'einkommen' })}
                />
              ) : (
                <li className="px-4 py-3 text-slate-700">
                  Für das Einkommen brauchst du zuerst eine Kategorie der Art Einnahme
                  (Einstellungen → Kategorien).
                </li>
              ))}
          </ul>
        </section>
      )}

      {daten && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Geplante Einmalzahlungen</h3>
            <button
              onClick={() => setDialog({ art: 'einmal' })}
              className="text-sm text-slate-700 underline"
            >
              + Neu
            </button>
          </div>
          {daten.einmalzahlungen.length === 0 ? (
            <p className="text-sm text-slate-600">
              Noch keine geplant. Hier gehören zum Beispiel Umzug oder Kücheneinbau hin.
            </p>
          ) : (
            <>
              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-sm">
                {daten.einmalzahlungen.map((z) => (
                  <Zeile
                    key={z.id}
                    titel={z.notiz}
                    text={
                      `${monatLang(z.datum.slice(0, 7))}: ${formatBetrag(z.betrag)}` +
                      (z.datum.slice(0, 7) < monatAlsIso() ? ' (vorbei, zählt nicht mehr)' : '')
                    }
                    knopf="ändern"
                    onKlick={() => setDialog({ art: 'einmal', eintrag: z })}
                    onLoeschen={() => einmalzahlungLoeschen(z)}
                  />
                ))}
              </ul>
              <p className="text-sm text-slate-600">
                Ist etwas bezahlt, buche es normal und lösche es hier, sonst zählt es doppelt.
              </p>
            </>
          )}
        </section>
      )}

      {ergebnis && <Tabelle jahre={ergebnis.jahre} tiefpunkt={ergebnis.tiefpunkt} />}

      {dialog?.art === 'startwert' && (
        <StartwertBearbeiten onFertig={fertig} onAbbrechen={schliessen} />
      )}
      {dialog?.art === 'einkommen' && (
        <EinkommenAnlegen
          kategorien={einnahmeKategorien}
          onFertig={fertig}
          onAbbrechen={schliessen}
        />
      )}
      {dialog?.art === 'betrag' && (
        <FixbetragBearbeiten posten={dialog.eintrag} onFertig={fertig} onAbbrechen={schliessen} />
      )}
      {dialog?.art === 'einmal' && (
        <EinmalzahlungBearbeiten
          zahlung={dialog.eintrag}
          onFertig={fertig}
          onAbbrechen={schliessen}
        />
      )}
    </div>
  )
}

function Zeile({ titel, text, knopf, onKlick, onLoeschen }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
      <div>
        <div className="font-medium text-slate-900">{titel}</div>
        <div className="text-slate-600">{text}</div>
      </div>
      <div className="flex gap-4">
        <button onClick={onKlick} className="text-slate-700 underline">
          {knopf}
        </button>
        {onLoeschen && (
          <button onClick={onLoeschen} className="text-red-700 underline">
            löschen
          </button>
        )}
      </div>
    </li>
  )
}

function Ergebnis({ ergebnis }) {
  const { saldoHeute, tiefpunkt, zeilen, rueckzahlungen, gekappt } = ergebnis
  const letzte = zeilen.at(-1)
  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white px-4 py-4">
      <dl className="grid gap-4 sm:grid-cols-3">
        <Kennzahl name="Niedrigster Stand" wert={tiefpunkt.saldo} text={`Ende ${monatLang(tiefpunkt.monat)}`} />
        <Kennzahl name="Heute laut App" wert={saldoHeute} text="Weicht dein Konto ab, aktualisiere den Startwert." />
        <Kennzahl name="Am Ende der Prognose" wert={letzte.saldo} text={`Ende ${monatLang(letzte.monat)}`} />
      </dl>
      {tiefpunkt.saldo < 0 && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          ⚠ Nach diesem Plan reicht das Geld ab {monatLang(zeilen.find((z) => z.saldo < 0).monat)}{' '}
          nicht mehr aus.
        </p>
      )}
      <PrognoseDiagramm zeilen={zeilen} tiefpunkt={tiefpunkt} />
      {rueckzahlungen.map((r) => (
        <p key={r.id} className="text-sm text-slate-700">
          {r.name}:{' '}
          {r.monat
            ? `vollständig zurückgezahlt im ${monatLang(r.monat)}.`
            : r.offen > 0
              ? `im Prognosezeitraum nicht vollständig zurückgezahlt, offen bleiben ${formatBetrag(r.offen)}.`
              : 'bereits vollständig zurückgezahlt.'}
        </p>
      ))}
      {gekappt && (
        <p className="text-sm text-slate-700">Die Prognose endet nach zehn Jahren.</p>
      )}
    </section>
  )
}

function Kennzahl({ name, wert, text }) {
  return (
    <div>
      <dt className="text-sm text-slate-600">{name}</dt>
      <dd>
        <span className={`text-xl font-semibold ${wert < 0 ? 'text-red-700' : 'text-slate-900'}`}>
          {formatBetrag(wert)}
        </span>
        <span className="block text-sm text-slate-600">{text}</span>
      </dd>
    </div>
  )
}

const SPALTEN = [
  ['einnahmen', 'Einnahmen', 1],
  ['fixkosten', 'Fixkosten', -1],
  ['sparraten', 'Sparraten', -1],
  ['ruecklagen', 'Rücklagen', -1],
  ['budgets', 'Budgets', -1],
  ['einmalig', 'Einmalig', 1],
]

function Tabelle({ jahre, tiefpunkt }) {
  const [offen, setOffen] = useState(() => new Set(jahre.slice(0, 2).map((j) => j.jahr)))
  function umschalten(jahr) {
    const neu = new Set(offen)
    if (!neu.delete(jahr)) neu.add(jahr)
    setOffen(neu)
  }
  const zelle = 'whitespace-nowrap px-3 py-2 text-right tabular-nums'
  const erste = 'sticky left-0 whitespace-nowrap px-3 py-2 text-left'
  const saldoFarbe = (wert) => (wert < 0 ? 'text-red-700' : 'text-slate-900')
  const zahl = (wert, vorzeichen) => formatBetrag(wert === 0 ? 0 : wert * vorzeichen)

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-900">Monat für Monat</h3>
      <p className="text-sm text-slate-600">
        Beim laufenden Monat steht nur, was bis Monatsende noch offen ist. Tippe auf ein Jahr, um
        die Monate ein- oder auszublenden. Auf dem Handy lässt sich die Tabelle seitlich wischen.
      </p>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm text-slate-700">
          <thead>
            <tr className="border-b border-slate-300 text-slate-600">
              <th className={`${erste} bg-white font-medium`}>Monat</th>
              <th className={`${zelle} font-medium`}>Saldo am Ende</th>
              {SPALTEN.map(([feld, name]) => (
                <th key={feld} className={`${zelle} font-medium`}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {jahre.map((j) => (
              <Fragment key={j.jahr}>
                <tr className="border-b border-slate-200 bg-slate-100 font-semibold text-slate-900">
                  <th className={`${erste} bg-slate-100`}>
                    <button
                      onClick={() => umschalten(j.jahr)}
                      aria-expanded={offen.has(j.jahr)}
                      className="font-semibold"
                    >
                      {offen.has(j.jahr) ? '▾' : '▸'} {j.jahr}
                    </button>
                  </th>
                  <td className={`${zelle} ${saldoFarbe(j.saldo)}`}>{formatBetrag(j.saldo)}</td>
                  {SPALTEN.map(([feld, , vorzeichen]) => (
                    <td key={feld} className={zelle}>
                      {zahl(j[feld], vorzeichen)}
                    </td>
                  ))}
                </tr>
                {offen.has(j.jahr) &&
                  j.zeilen.map((z) => (
                    <tr key={z.monat} className="border-b border-slate-100">
                      <th className={`${erste} bg-white font-normal`}>{monatsname(z.monat)}</th>
                      <td className={`${zelle} font-medium ${saldoFarbe(z.saldo)}`}>
                        {z.monat === tiefpunkt.monat && (
                          <span className="mr-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                            Tiefpunkt
                          </span>
                        )}
                        {formatBetrag(z.saldo)}
                      </td>
                      {SPALTEN.map(([feld, , vorzeichen]) => (
                        <td key={feld} className={zelle}>
                          {zahl(z[feld], vorzeichen)}
                        </td>
                      ))}
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
