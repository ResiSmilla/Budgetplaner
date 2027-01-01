// Berechnungslogik für Budgets, bewusst getrennt von der Darstellung
// (Abschnitt 6 und 13 der Spezifikation: "Rechenlogik von der Darstellung
// trennen"). Jede Funktion hier ist pur — sie bekommt Zahlen/Daten herein und
// gibt Zahlen/Daten zurück, ohne selbst Daten zu laden.

export function tageImMonat(datum = new Date()) {
  return new Date(datum.getFullYear(), datum.getMonth() + 1, 0).getDate()
}

export function vergangeneTage(datum = new Date()) {
  return datum.getDate()
}

export function verbleibendeTage(datum = new Date()) {
  return tageImMonat(datum) - vergangeneTage(datum) + 1
}

// Kategoriestand: Ist, Rest und Tagesrest für eine einzelne Kategorie im
// laufenden Monat.
export function kategorieStand({ budget, ist, datum = new Date() }) {
  const rest = budget - ist
  const tagesrest = rest / verbleibendeTage(datum)
  return { ist, rest, tagesrest }
}

// Hochrechnung: Tagesschnitt, Monatsprognose und ggf. das Datum, an dem das
// Budget bei aktuellem Tempo aufgebraucht wäre. Bei weniger als drei
// vergangenen Tagen gibt es noch keine belastbare Aussage (Abschnitt 6).
export function hochrechnung({ ist, budget, datum = new Date() }) {
  const vergangen = vergangeneTage(datum)
  if (vergangen < 3) return null

  const tagesschnitt = ist / vergangen
  const prognose = tagesschnitt * tageImMonat(datum)

  let erschoepftAm = null
  if (tagesschnitt > 0) {
    const rest = budget - ist
    const tageBisErschoepft = rest / tagesschnitt
    const moeglichesDatum = new Date(datum)
    moeglichesDatum.setDate(moeglichesDatum.getDate() + Math.ceil(tageBisErschoepft))
    const monatsende = new Date(datum.getFullYear(), datum.getMonth(), tageImMonat(datum))
    if (tageBisErschoepft >= 0 && moeglichesDatum <= monatsende) {
      erschoepftAm = moeglichesDatum
    }
  }

  return { tagesschnitt, prognose, erschoepftAm }
}

// --- Ab hier: Ausbaustufe 4 (Fixkosten, Sparraten, Rücklagen) -------------

// Der für einen Monat gültige Betrag aus einer Liste von fixbetraege-Zeilen
// (Abschnitt 5): der Eintrag mit dem größten gueltig_ab, das nicht in der
// Zukunft liegt. Außerhalb von laeuftVon/laeuftBis zählt die Position nicht
// mit (0).
export function betragImMonat(fixbetraegeListe, monat, laeuftVon, laeuftBis) {
  if (laeuftVon && monat < laeuftVon) return 0
  if (laeuftBis && monat > laeuftBis) return 0

  let gueltiger = null
  for (const eintrag of fixbetraegeListe ?? []) {
    if (eintrag.gueltig_ab <= monat) {
      if (!gueltiger || eintrag.gueltig_ab > gueltiger.gueltig_ab) {
        gueltiger = eintrag
      }
    }
  }
  return gueltiger ? Number(gueltiger.betrag) : 0
}

const PERIODE = { monatlich: 1, vierteljaehrlich: 3, halbjaehrlich: 6, jaehrlich: 12 }

// Fortlaufende Nummer eines Monats, damit sich mit YYYY-MM rechnen lässt.
export function monatsIndex(monatIso) {
  const [jahr, monat] = monatIso.split('-').map(Number)
  return jahr * 12 + monat - 1
}

export function monatAusIndex(index) {
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

// Der in einem Monat tatsächlich fällige Betrag einer Position. Eine jährliche
// Position zählt nur in ihrem Fälligkeitsmonat, nicht in jedem Monat.
// nurOffene: Termine vor der nächsten Fälligkeit sind bereits gebucht und
// zählen nicht mehr mit (für die Prognose).
export function faelligerBetrag(posten, monat, { nurOffene = false } = {}) {
  if (posten.naechste_faelligkeit) {
    const abstand = monatsIndex(monat) - monatsIndex(posten.naechste_faelligkeit)
    if (nurOffene && abstand < 0) return 0
    if (abstand % (PERIODE[posten.rhythmus] ?? 1) !== 0) return 0
  }
  return betragImMonat(posten.fixbetraege, monat, posten.laeuft_von, posten.laeuft_bis)
}

// Nächste bereits hinterlegte Betragsänderung nach einem Monat (Abschnitt 7:
// "zeigen den nächsten abweichenden Betrag samt Datum"). Liefert den Eintrag
// mit dem kleinsten gueltig_ab, das noch in der Zukunft liegt, oder null,
// wenn keine künftige Änderung hinterlegt ist.
export function naechsteAenderung(fixbetraegeListe, monat) {
  let naechster = null
  for (const eintrag of fixbetraegeListe ?? []) {
    if (eintrag.gueltig_ab > monat) {
      if (!naechster || eintrag.gueltig_ab < naechster.gueltig_ab) {
        naechster = eintrag
      }
    }
  }
  return naechster ? { monat: naechster.gueltig_ab, betrag: Number(naechster.betrag) } : null
}

// Nächster Fälligkeitstermin nach einem Rhythmus, ausgehend von einem
// ISO-Datum (YYYY-MM-DD). Der Tag wird auf den letzten Tag des Zielmonats
// begrenzt (z. B. 31. Januar + 1 Monat -> 28./29. Februar, nicht 3. März).
export function naechsterTermin(datumIso, rhythmus) {
  const monate = { monatlich: 1, vierteljaehrlich: 3, halbjaehrlich: 6, jaehrlich: 12 }[
    rhythmus
  ] ?? 1
  const [jahr, monat, tag] = datumIso.split('-').map(Number)
  const zielMonatIndex = monat - 1 + monate
  const letzterTagZielmonat = new Date(jahr, zielMonatIndex + 1, 0).getDate()
  const datum = new Date(jahr, zielMonatIndex, Math.min(tag, letzterTagZielmonat))
  const j = datum.getFullYear()
  const m = String(datum.getMonth() + 1).padStart(2, '0')
  const t = String(datum.getDate()).padStart(2, '0')
  return `${j}-${m}-${t}`
}

// Summe betragImMonat über eine Liste aktiver Fixkosten-/Sparraten-Positionen
// (Abschnitt 6: "fixkostenMonat"). Jede Position bringt ihre fixbetraege
// bereits mit (siehe lib/fixkosten.js).
export function fixkostenMonat(positionen, monat) {
  return (positionen ?? [])
    .filter((p) => p.aktiv)
    .reduce((summe, p) => summe + faelligerBetrag(p, monat), 0)
}

// Restschuld: Gesamtbetrag abzüglich bereits geleisteter Raten (nur sinnvoll,
// wenn ein gesamtbetrag hinterlegt ist).
export function restschuld(gesamtbetrag, bereitsGezahlt) {
  if (gesamtbetrag == null) return null
  return gesamtbetrag - bereitsGezahlt
}

const aufCent = (zahl) => Math.round(zahl * 100) / 100

// Tag, an dem die Zuführung eines Monats in den Topf zählt. In kürzeren
// Monaten der letzte Tag. Ohne Angabe der Erste.
export function zufuehrungstag(topf, monat) {
  const [jahr, m] = monat.split('-').map(Number)
  const tag = Math.min(topf.buchungstag ?? 1, new Date(jahr, m, 0).getDate())
  return `${monat}-${String(tag).padStart(2, '0')}`
}

// Wie viele Zuführungen bis einschließlich `bis` (YYYY-MM-DD) in den Topf
// geflossen sind. Was am Tag des eingetragenen Bestands schon überwiesen war,
// steckt in diesem Bestand und zählt nicht noch einmal.
function anzahlZufuehrungen(topf, bis) {
  const beginn = (topf.bestand_ab ?? topf.erstellt_am).slice(0, 10)
  const ersterMonat = monatsIndex(beginn.slice(0, 7))
  let anzahl = 0
  for (let m = ersterMonat; m <= monatsIndex(bis.slice(0, 7)); m++) {
    const tag = zufuehrungstag(topf, monatAusIndex(m))
    if (tag <= bis && (!topf.bestand_ab || tag > beginn)) anzahl++
  }
  return anzahl
}

// Bestand eines Rücklagentopfs am Tag `heute`: eingetragener Bestand plus
// Zuführungen seither (virtuell berechnet, nicht als einzelne Buchungen
// gespeichert) abzüglich der gegen den Topf gebuchten Ausgaben (Abschnitt 5).
// Buchungen bis zum Tag des eingetragenen Bestands sind darin schon enthalten.
export function ruecklagenBestand({ topf, heute, buchungen }) {
  const entnahmen = buchungen
    .filter((b) => !topf.bestand_ab || b.datum > topf.bestand_ab)
    .reduce((s, b) => s + Math.abs(Number(b.betrag)), 0)
  return aufCent(
    Number(topf.anfangsbestand ?? 0) +
      anzahlZufuehrungen(topf, heute) * Number(topf.monatliche_zufuehrung) -
      entnahmen
  )
}

// Was sich am Topf ändert, wenn Zuführung oder Buchungstag neu gesetzt werden.
// Frühere Monate bleiben, wie sie waren. Der laufende Monat bleibt es nur, wenn
// seine Zuführung schon gezählt ist und auch nach dem neuen Tag schon zählt.
// ab: erster Monat, in dem der neue Betrag gilt.
export function zufuehrungAendern({ topf, heute, zufuehrung, buchungstag }) {
  const neu = { ...topf, buchungstag }
  const alt = Number(topf.monatliche_zufuehrung)
  const monat = heute.slice(0, 7)
  const index = monatsIndex(monat)
  const vorherEnde = `${monatAusIndex(index - 1)}-31`
  const monatBleibt =
    zufuehrungstag(topf, monat) <= heute && zufuehrungstag(neu, monat) <= heute
  const vergangen =
    anzahlZufuehrungen(topf, vorherEnde) * alt - anzahlZufuehrungen(neu, vorherEnde) * zufuehrung
  const laufend = monatBleibt
    ? (anzahlZufuehrungen(topf, heute) - anzahlZufuehrungen(topf, vorherEnde)) * alt -
      (anzahlZufuehrungen(neu, heute) - anzahlZufuehrungen(neu, vorherEnde)) * zufuehrung
    : 0
  return {
    ab: monatBleibt ? monatAusIndex(index + 1) : monat,
    anfangsbestand: aufCent(Number(topf.anfangsbestand ?? 0) + vergangen + laufend),
  }
}

// Das in einem Monat geltende Budget einer Kategorie: der jüngste Eintrag bis
// zu diesem Monat. null, wenn noch keines festgelegt ist.
export function budgetImMonat(budgets, kategorieId, monat) {
  let gueltig = null
  for (const b of budgets) {
    if (b.kategorie_id !== kategorieId || b.monat > monat) continue
    if (!gueltig || b.monat > gueltig.monat) gueltig = b
  }
  return gueltig ? Number(gueltig.betrag) : null
}

// Was in einem Monat verplant ist und was vom Einkommen übrig bleibt (Planung).
// Im laufenden Monat zählt dazu, was in Einnahme-Kategorien ohne Planwert
// gebucht ist (z. B. sonstige Einnahmen).
export function monatsrechnung({
  monat,
  istLaufenderMonat,
  positionen,
  toepfe,
  variable,
  budgets: budgetListe,
  einnahmenJeKategorie,
}) {
  const summeFuer = (art) =>
    fixkostenMonat(
      positionen.filter((p) => p.kategorien?.art === art),
      monat
    )
  const geplant = new Set(
    positionen.filter((p) => p.aktiv && p.kategorien?.art === 'einnahme').map((p) => p.kategorie_id)
  )
  const ungeplant = Object.entries(istLaufenderMonat ? einnahmenJeKategorie : {})
    .filter(([id]) => !geplant.has(id))
    .reduce((s, [, betrag]) => s + betrag, 0)
  const einkommen = aufCent(summeFuer('einnahme') + ungeplant)
  const fixkosten = summeFuer('fix')
  const sparraten = summeFuer('sparen')
  const ruecklagen = toepfe.reduce((s, t) => s + Number(t.monatliche_zufuehrung || 0), 0)
  const budgets = variable.reduce(
    (s, k) => s + (budgetImMonat(budgetListe, k.id, monat) ?? 0),
    0
  )
  const verplant = aufCent(fixkosten + sparraten + ruecklagen + budgets)
  return {
    einkommen,
    fixkosten,
    sparraten,
    ruecklagen,
    budgets,
    verplant,
    rest: aufCent(einkommen - verplant),
  }
}
