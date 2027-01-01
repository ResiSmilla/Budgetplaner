// Ausbaustufe 8: Jahresauswertung, Vermögen und Sparziele. Reine Rechenlogik
// ohne Datenbankzugriff.
import { faelligerBetrag, monatsIndex, ruecklagenBestand, zufuehrungstag } from './budget.js'

const MONATE = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
const OHNE_GRUPPE = 'Ohne Gruppe'
const aufCent = (zahl) => Math.round(zahl * 100) / 100
const leer = () => Array(12).fill(0)

// Zuführung eines Topfs in einem Monat. Ohne Verlauf (Töpfe von vor Stufe 8)
// gilt der heutige Betrag ab dem Anlegen.
export function zufuehrungImMonat(topf, monat) {
  const verlauf = topf.zufuehrung_verlauf ?? []
  if (verlauf.length === 0) {
    return topf.erstellt_am.slice(0, 7) <= monat ? Number(topf.monatliche_zufuehrung) : 0
  }
  let gueltig = null
  for (const e of verlauf) if (e.ab <= monat && (!gueltig || e.ab >= gueltig.ab)) gueltig = e
  return gueltig ? Number(gueltig.betrag) : 0
}

// Neuer Eintrag im Verlauf; ein vorhandener für denselben Monat wird ersetzt.
export function verlaufErgaenzen(topf, ab, betrag) {
  let verlauf = topf?.zufuehrung_verlauf ?? []
  if (topf && verlauf.length === 0) {
    verlauf = [{ ab: topf.erstellt_am.slice(0, 7), betrag: Number(topf.monatliche_zufuehrung) }]
  }
  return [...verlauf.filter((e) => e.ab !== ab), { ab, betrag }]
}

// Ein Jahr Monat für Monat: Summen je Bereich und Ausgaben je Gruppe mit ihren
// Posten. heute: YYYY-MM-DD. Kategorien mit gleichem Namen und gleicher Gruppe zählen zusammen.
export function jahresauswertung({ jahr, heute, buchungen, kategorien, toepfe }) {
  const kategorieVon = Object.fromEntries(kategorien.map((k) => [k.id, k]))
  const topfVon = Object.fromEntries(toepfe.map((t) => [t.id, t]))

  const bereiche = {
    einnahmen: leer(),
    fixkosten: leer(),
    alltag: leer(),
    toepfe: leer(),
    sparraten: leer(),
  }
  const gruppen = {}
  const belegt = new Set()

  for (const b of buchungen) {
    if (b.datum.slice(0, 4) !== jahr) continue
    const m = Number(b.datum.slice(5, 7)) - 1
    const betrag = Number(b.betrag)
    belegt.add(m)
    const topf = topfVon[b.ruecklage_id]
    const kategorie = kategorieVon[b.kategorie_id]
    if (!topf && (kategorie ? kategorie.art === 'einnahme' : betrag > 0)) {
      bereiche.einnahmen[m] += betrag
      continue
    }
    const bereich = topf
      ? 'toepfe'
      : { fix: 'fixkosten', sparen: 'sparraten' }[kategorie?.art] ?? 'alltag'
    bereiche[bereich][m] -= betrag

    const name = topf ? `Topf ${topf.name}` : (kategorie?.name ?? 'Ohne Kategorie')
    const gruppe = (topf ?? kategorie)?.gruppe || OHNE_GRUPPE
    const posten = ((gruppen[gruppe] ??= {})[name] ??= leer())
    posten[m] -= betrag
  }

  // Durchschnitt nur über Monate, in denen etwas gebucht ist.
  const anzahl = belegt.size
  const zeile = (name, werte) => {
    const gerundet = werte.map(aufCent)
    const summe = aufCent(gerundet.reduce((s, w) => s + w, 0))
    return { name, werte: gerundet, summe, schnitt: anzahl ? aufCent(summe / anzahl) : 0 }
  }
  const nachSumme = (a, b) => b.summe - a.summe

  const ausgaben = MONATE.map(
    (_, m) => bereiche.fixkosten[m] + bereiche.alltag[m] + bereiche.toepfe[m] + bereiche.sparraten[m]
  )
  const gelegt = MONATE.map((mm) => {
    const monat = `${jahr}-${mm}`
    return toepfe.reduce(
      (s, t) => s + (zufuehrungstag(t, monat) <= heute ? zufuehrungImMonat(t, monat) : 0),
      0
    )
  })

  const einnahmen = zeile('Einnahmen', bereiche.einnahmen)
  const fixkosten = zeile('Fixkosten', bereiche.fixkosten)
  return {
    monate: MONATE.map((mm) => `${jahr}-${mm}`),
    belegt: MONATE.map((_, m) => belegt.has(m)),
    anzahl,
    einnahmen,
    bereiche: [
      fixkosten,
      zeile('Alltag', bereiche.alltag),
      zeile('Aus Töpfen bezahlt', bereiche.toepfe),
      zeile('Sparraten', bereiche.sparraten),
    ],
    ausgaben: zeile('Ausgaben', ausgaben),
    uebrig: zeile('Übrig', MONATE.map((_, m) => bereiche.einnahmen[m] - ausgaben[m])),
    gelegt: zeile('In Töpfe gelegt', gelegt),
    anteilFixkosten: einnahmen.summe > 0 ? (fixkosten.summe / einnahmen.summe) * 100 : null,
    gruppen: Object.entries(gruppen)
      .map(([name, posten]) => ({
        ...zeile(name, MONATE.map((_, m) => Object.values(posten).reduce((s, w) => s + w[m], 0))),
        posten: Object.entries(posten).map(([n, w]) => zeile(n, w)).sort(nachSumme),
      }))
      .sort((a, b) => (a.name === OHNE_GRUPPE) - (b.name === OHNE_GRUPPE) || nachSumme(a, b)),
  }
}

// Startseite "Nach Bereich": je Gruppe, was im Monat vorgesehen ist (Budgets,
// Fixkosten, Sparraten, Zuführungen in Töpfe) und was davon bezahlt ist.
//
// Eine Zuführung zählt ab ihrem Buchungstag als erledigt. Zahlungen aus dem Topf
// stehen nur als Hinweis dabei (ausTopf), denn das Geld dafür war schon
// zurückgelegt. Erst was der Topf nicht deckt, zählt als zusätzliche Ausgabe.
export function bereicheImMonat({
  heute,
  kategorien,
  budgets,
  positionen,
  toepfe,
  ausgabenJeKategorie,
  ausgabenJeTopf,
  topfBuchungen,
}) {
  const monat = heute.slice(0, 7)
  const vorgesehen = {}
  for (const k of kategorien) {
    if (k.art === 'variabel' && k.aktiv) vorgesehen[k.id] = budgets[k.id] ?? 0
  }
  for (const p of positionen) {
    if (!p.aktiv || p.kategorien?.art === 'einnahme') continue
    vorgesehen[p.kategorie_id] = (vorgesehen[p.kategorie_id] ?? 0) + faelligerBetrag(p, monat)
  }

  const gruppen = {}
  const aufnehmen = (gruppe, posten) => {
    if (posten.vorgesehen === 0 && posten.bezahlt === 0 && !posten.ausTopf) return
    ;(gruppen[gruppe || OHNE_GRUPPE] ??= []).push(posten)
  }
  for (const k of kategorien) {
    if (k.art === 'einnahme') continue
    aufnehmen(k.gruppe, {
      id: k.id,
      name: k.name,
      vorgesehen: aufCent(vorgesehen[k.id] ?? 0),
      bezahlt: aufCent(ausgabenJeKategorie[k.id] ?? 0),
    })
  }
  for (const topf of toepfe) {
    const zufuehrung = zufuehrungImMonat(topf, monat)
    const ausgegeben = ausgabenJeTopf[topf.id] ?? 0
    const bestand = ruecklagenBestand({ topf, heute, buchungen: topfBuchungen[topf.id] ?? [] })
    const ungedeckt = Math.min(ausgegeben, Math.max(0, -bestand))
    const gebucht = zufuehrungstag(topf, monat) <= heute ? zufuehrung : 0
    aufnehmen(topf.gruppe, {
      id: topf.id,
      name: `Topf ${topf.name}`,
      vorgesehen: aufCent(zufuehrung),
      bezahlt: aufCent(gebucht + ungedeckt),
      ausTopf: aufCent(ausgegeben - ungedeckt),
    })
  }

  return Object.entries(gruppen)
    .map(([name, posten]) => ({ name, ...standAus(posten), posten }))
    .sort(
      (a, b) =>
        (a.name === OHNE_GRUPPE) - (b.name === OHNE_GRUPPE) || a.name.localeCompare(b.name, 'de')
    )
}

// Summen mehrerer Posten. rest ist negativ, wenn mehr bezahlt als vorgesehen ist.
export function standAus(posten) {
  const summe = (feld) => aufCent(posten.reduce((s, p) => s + p[feld], 0))
  const vorgesehen = summe('vorgesehen')
  const bezahlt = summe('bezahlt')
  return { vorgesehen, bezahlt, rest: aufCent(vorgesehen - bezahlt) }
}

// Vermögenspositionen mit jüngstem Wert und Veränderung zum Eintrag davor.
export function vermoegensstand(eintraege) {
  const jePosition = {}
  for (const e of eintraege) (jePosition[e.position] ??= []).push(e)
  return Object.entries(jePosition)
    .map(([position, liste]) => {
      const verlauf = [...liste].sort((a, b) => b.monat.localeCompare(a.monat))
      const [aktuell, davor] = verlauf
      return {
        position,
        wert: Number(aktuell.wert),
        monat: aktuell.monat,
        veraenderung: davor ? aufCent(Number(aktuell.wert) - Number(davor.wert)) : null,
        davorMonat: davor?.monat ?? null,
        verlauf,
      }
    })
    .sort((a, b) => a.position.localeCompare(b.position, 'de'))
}

// Fortschritt eines Sparziels und was bis zum Zieldatum monatlich nötig ist.
export function zielFortschritt({ zielbetrag, stand, zieldatum, heute }) {
  const rest = Math.max(0, aufCent(Number(zielbetrag) - stand))
  const monate = zieldatum ? monatsIndex(zieldatum) - monatsIndex(heute) : null
  return {
    rest,
    anteil: Math.min(100, Math.max(0, (stand / Number(zielbetrag)) * 100)),
    monate,
    proMonat: rest > 0 && monate > 0 ? Math.ceil(rest / monate) : null,
  }
}
