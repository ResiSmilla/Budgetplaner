import { useCallback, useEffect, useState } from 'react'
import { kategorienLaden } from '../lib/kategorien'
import {
  fixkostenLaden,
  fixkostenAktualisieren,
  fixkostenLoeschen,
} from '../lib/fixkosten'
import { ruecklageLoeschen, ruecklagenLaden } from '../lib/ruecklagen'
import {
  summenJeKategorieDesMonats,
  summeGezahltJeKategorie,
  buchungenJeRuecklage,
} from '../lib/buchungen'
import {
  betragImMonat,
  fixkostenMonat,
  jahressumme,
  naechsteAenderung,
  restschuld,
  ruecklagenBestand,
} from '../logik/budget'
import { formatBetrag, formatDatum, formatMonatKurz, monatAlsIso } from '../logik/format'
import { FixkostenBearbeiten } from './FixkostenBearbeiten'
import { FixbetragBearbeiten } from './FixbetragBearbeiten'
import { RuecklageBearbeiten } from './RuecklageBearbeiten'
import { SonderzahlungErfassen } from './SonderzahlungErfassen'

const RHYTHMUS_KURZ = {
  monatlich: 'monatlich',
  vierteljaehrlich: 'vierteljährlich',
  halbjaehrlich: 'halbjährlich',
  jaehrlich: 'jährlich',
}

// Bildschirm 3 (Abschnitt 7): Fixkosten und Rücklagen. Das 12-Monats-
// Verlaufsdiagramm aus der Spezifikation ist bewusst nicht enthalten —
// Diagramme sind laut Abschnitt 4 ausdrücklich einem späteren Ausbaustand
// vorbehalten (Recharts wurde noch nicht eingebunden).
export function FixkostenRuecklagen({ onZurueck, onRuecklageWaehlen }) {
  const [kategorien, setKategorien] = useState([])
  const [fixkosten, setFixkosten] = useState([])
  const [ruecklagen, setRuecklagen] = useState([])
  const [einnahmenGesamt, setEinnahmenGesamt] = useState(0)
  const [geleistetJeKategorie, setGeleistetJeKategorie] = useState({})
  const [buchungenJeTopf, setBuchungenJeTopf] = useState({})
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)

  const [bearbeitetePosition, setBearbeitetePosition] = useState(null)
  const [neuePosition, setNeuePosition] = useState(false)
  const [betragFuerPosition, setBetragFuerPosition] = useState(null)
  const [sonderzahlungFuer, setSonderzahlungFuer] = useState(null)
  const [bearbeiteterTopf, setBearbeiteterTopf] = useState(null)
  const [neuerTopf, setNeuerTopf] = useState(false)

  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    setLaedt(true)
    const kategorienAbfrage = kategorienLaden({ nurAktiv: false, arten: ['fix', 'sparen'] })
    Promise.all([
      kategorienAbfrage,
      fixkostenLaden({ nurAktiv: false }),
      ruecklagenLaden(),
      summenJeKategorieDesMonats(),
      kategorienAbfrage.then((liste) => summeGezahltJeKategorie(liste.map((k) => k.id))),
      buchungenJeRuecklage(),
    ])
      .then(
        ([
          geladeneKategorien,
          geladeneFixkosten,
          geladeneRuecklagen,
          summen,
          geleistet,
          topfBuchungen,
        ]) => {
          if (abgebrochen) return
          setKategorien(geladeneKategorien.filter((k) => k.aktiv))
          // Das geplante Einkommen wird unter "Prognose" gepflegt.
          setFixkosten(geladeneFixkosten.filter((f) => f.kategorien?.art !== 'einnahme'))
          setRuecklagen(geladeneRuecklagen)
          setEinnahmenGesamt(summen.einnahmenGesamt)
          setGeleistetJeKategorie(geleistet)
          setBuchungenJeTopf(topfBuchungen)
        }
      )
      .catch((e) => {
        if (!abgebrochen) setFehler(e.message)
      })
      .finally(() => {
        if (!abgebrochen) setLaedt(false)
      })
    return () => {
      abgebrochen = true
    }
  }, [version])

  const bestandVon = (topf) =>
    ruecklagenBestand({
      topf,
      bisMonat: monatAlsIso(),
      buchungen: buchungenJeTopf[topf.id] ?? [],
    })

  // Deaktivieren gibt es nicht mehr. Früher deaktivierte Positionen lassen sich
  // weiterhin aktivieren.
  async function handleAktivieren(posten) {
    setFehler(null)
    try {
      await fixkostenAktualisieren(posten.id, { aktiv: true })
      neuLaden()
    } catch (e) {
      setFehler(e.message)
    }
  }

  async function handleTopfLoeschen(topf) {
    if (
      !window.confirm(
        `Topf „${topf.name}“ endgültig löschen?\n\nDie monatliche Zuführung von ${formatBetrag(
          Number(topf.monatliche_zufuehrung)
        )} fällt weg.`
      )
    )
      return
    try {
      await ruecklageLoeschen(topf.id)
      neuLaden()
    } catch (e) {
      // Als Dialog, weil die Fehlerzeile weit oben und hier nicht im Blick ist.
      window.alert(e.message)
    }
  }

  // Die Beträge stehen mit in der Rückfrage, damit sich gleichnamige Positionen
  // unterscheiden lassen.
  async function handleLoeschen(posten) {
    const betraege = [...posten.fixbetraege]
      .sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab))
      .map((b) => `ab ${formatMonatKurz(b.gueltig_ab)}: ${formatBetrag(Number(b.betrag))}`)
    const frage = [
      `${posten.aktiv ? 'Aktive' : 'Deaktivierte'} Position „${posten.name}“ endgültig löschen?`,
      betraege.join('\n'),
      'Bereits erfasste Buchungen bleiben erhalten.',
    ]
    if (!window.confirm(frage.filter(Boolean).join('\n\n'))) return
    setFehler(null)
    try {
      await fixkostenLoeschen(posten.id)
      neuLaden()
    } catch (e) {
      setFehler(e.message)
    }
  }

  const monat = monatAlsIso()
  const fixkostenPositionen = fixkosten.filter((f) => f.kategorien?.art === 'fix')
  const sparratenPositionen = fixkosten.filter((f) => f.kategorien?.art === 'sparen')

  const fixkostenMonatSumme = fixkostenMonat(fixkostenPositionen, monat)
  const fixkostenJahresSumme = jahressumme(fixkostenPositionen, monat)
  const sparratenMonatSumme = fixkostenMonat(sparratenPositionen, monat)
  const anteilAnEinnahmen =
    einnahmenGesamt > 0 ? (fixkostenMonatSumme / einnahmenGesamt) * 100 : 0

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-6">
      <button onClick={onZurueck} className="text-sm text-slate-500">
        ‹ Zurück
      </button>

      <h2 className="text-lg font-semibold text-slate-900">Fixkosten und Rücklagen</h2>

      {fehler && <p className="text-sm text-red-600">{fehler}</p>}
      {laedt && <p className="text-sm text-slate-400">Wird geladen …</p>}

      <section className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Fixkosten diesen Monat</span>
          <span className="font-medium text-slate-900">
            {formatBetrag(fixkostenMonatSumme)}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-slate-500">Fixkosten dieses Jahr</span>
          <span className="font-medium text-slate-900">
            {formatBetrag(fixkostenJahresSumme)}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-slate-500">Anteil an Einnahmen</span>
          <span className="font-medium text-slate-900">
            {anteilAnEinnahmen.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %
          </span>
        </div>
        <div className="mt-3 border-t border-slate-100 pt-3" />
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Sparraten diesen Monat</span>
          <span className="font-medium text-slate-900">
            {formatBetrag(sparratenMonatSumme)}
          </span>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-medium text-slate-500">Fixkosten &amp; Sparraten</h3>
          <button
            onClick={() => setNeuePosition(true)}
            className="text-sm text-slate-500 underline"
          >
            + Neu
          </button>
        </div>

        {fixkosten.length === 0 && !laedt && (
          <p className="text-sm text-slate-400">Noch keine Position angelegt.</p>
        )}

        {fixkosten.length > 0 && (
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {fixkosten.map((posten) => {
              const betrag = betragImMonat(
                posten.fixbetraege,
                monat,
                posten.laeuft_von,
                posten.laeuft_bis
              )
              const aenderung = naechsteAenderung(posten.fixbetraege, monat)
              const rest =
                posten.gesamtbetrag != null
                  ? restschuld(
                      Number(posten.gesamtbetrag),
                      geleistetJeKategorie[posten.kategorie_id] ?? 0
                    )
                  : null

              return (
                <li key={posten.id} className="px-4 py-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div
                        className={
                          posten.aktiv ? 'font-medium text-slate-900' : 'text-slate-400 line-through'
                        }
                      >
                        {posten.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {formatBetrag(betrag)} · {RHYTHMUS_KURZ[posten.rhythmus] ?? posten.rhythmus}
                        {posten.naechste_faelligkeit
                          ? ` · nächste Fälligkeit ${formatDatum(posten.naechste_faelligkeit)}`
                          : ''}
                      </div>
                      {posten.laeuft_bis && (
                        <div className="text-xs text-slate-400">
                          endet {formatMonatKurz(posten.laeuft_bis)}
                        </div>
                      )}
                      {aenderung && (
                        <div className="text-xs text-slate-400">
                          ab {formatMonatKurz(aenderung.monat)}: {formatBetrag(aenderung.betrag)}
                        </div>
                      )}
                      {rest != null && (
                        <div className="text-xs text-slate-400">
                          Restschuld {formatBetrag(rest)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs">
                    <button
                      onClick={() => setBetragFuerPosition(posten)}
                      className="text-slate-500 underline"
                    >
                      neuer Betrag
                    </button>
                    {rest != null && (
                      <button
                        onClick={() => setSonderzahlungFuer(posten)}
                        className="text-slate-500 underline"
                      >
                        Sonderzahlung
                      </button>
                    )}
                    <button
                      onClick={() => setBearbeitetePosition(posten)}
                      className="text-slate-500 underline"
                    >
                      bearbeiten
                    </button>
                    {!posten.aktiv && (
                      <button
                        onClick={() => handleAktivieren(posten)}
                        className="text-slate-500 underline"
                      >
                        aktivieren
                      </button>
                    )}
                    <button
                      onClick={() => handleLoeschen(posten)}
                      className="text-red-700 underline"
                    >
                      löschen
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-medium text-slate-500">Rücklagentöpfe</h3>
          <button
            onClick={() => setNeuerTopf(true)}
            className="text-sm text-slate-500 underline"
          >
            + Neu
          </button>
        </div>

        {ruecklagen.length === 0 && !laedt && (
          <p className="text-sm text-slate-400">Noch kein Topf angelegt.</p>
        )}

        {ruecklagen.length > 0 && (
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {ruecklagen.map((topf) => {
              const bestand = bestandVon(topf)

              return (
                <li key={topf.id} className="px-4 py-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      onClick={() => onRuecklageWaehlen?.(topf)}
                      className="flex-1 text-left font-medium text-slate-900 hover:underline"
                    >
                      {topf.name}
                    </button>
                    <button
                      onClick={() => setBearbeiteterTopf(topf)}
                      className="shrink-0 text-xs text-slate-600 underline"
                    >
                      bearbeiten
                    </button>
                    <button
                      onClick={() => handleTopfLoeschen(topf)}
                      className="shrink-0 text-xs text-red-700 underline"
                    >
                      löschen
                    </button>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    Bestand {formatBetrag(bestand)} · Zuführung{' '}
                    {formatBetrag(Number(topf.monatliche_zufuehrung))}/Monat
                    {topf.zielbetrag != null
                      ? ` · Ziel ${formatBetrag(Number(topf.zielbetrag))}`
                      : ''}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {(neuePosition || bearbeitetePosition) && (
        <FixkostenBearbeiten
          posten={bearbeitetePosition}
          kategorien={kategorien}
          positionen={fixkosten}
          gezahltJeKategorie={geleistetJeKategorie}
          onFertig={() => {
            setNeuePosition(false)
            setBearbeitetePosition(null)
            neuLaden()
          }}
          onAbbrechen={() => {
            setNeuePosition(false)
            setBearbeitetePosition(null)
          }}
        />
      )}

      {betragFuerPosition && (
        <FixbetragBearbeiten
          posten={betragFuerPosition}
          onFertig={() => {
            setBetragFuerPosition(null)
            neuLaden()
          }}
          onAbbrechen={() => setBetragFuerPosition(null)}
        />
      )}

      {sonderzahlungFuer && (
        <SonderzahlungErfassen
          posten={sonderzahlungFuer}
          onFertig={() => {
            setSonderzahlungFuer(null)
            neuLaden()
          }}
          onAbbrechen={() => setSonderzahlungFuer(null)}
        />
      )}

      {(neuerTopf || bearbeiteterTopf) && (
        <RuecklageBearbeiten
          topf={bearbeiteterTopf}
          bestand={bearbeiteterTopf ? bestandVon(bearbeiteterTopf) : null}
          onFertig={() => {
            setNeuerTopf(false)
            setBearbeiteterTopf(null)
            neuLaden()
          }}
          onAbbrechen={() => {
            setNeuerTopf(false)
            setBearbeiteterTopf(null)
          }}
        />
      )}
    </div>
  )
}
