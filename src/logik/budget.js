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

// Ampel je Kategorie (Abschnitt 6). Rot hat Vorrang vor Gelb, Gelb vor Grün.
// Ohne hinterlegtes Budget gibt es keine Ampel (null).
export function ampelFarbe({ ist, budget, prognose }) {
  if (!budget || budget <= 0) return null
  if (ist > budget) return 'rot'
  if (ist >= 0.8 * budget || (prognose != null && prognose > budget)) return 'gelb'
  return 'gruen'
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

// Jahressumme: Monat für Monat aufgebaut (nicht einfach hochgerechnet), damit
// angekündigte Änderungen und auslaufende Positionen korrekt einfließen.
export function jahressumme(positionen, startMonat) {
  let summe = 0
  let [jahr, monat] = startMonat.split('-').map(Number)
  for (let i = 0; i < 12; i++) {
    const monatIso = `${jahr}-${String(monat).padStart(2, '0')}`
    summe += fixkostenMonat(positionen, monatIso)
    monat += 1
    if (monat > 12) {
      monat = 1
      jahr += 1
    }
  }
  return summe
}

// Restschuld: Gesamtbetrag abzüglich bereits geleisteter Raten (nur sinnvoll,
// wenn ein gesamtbetrag hinterlegt ist).
export function restschuld(gesamtbetrag, bereitsGezahlt) {
  if (gesamtbetrag == null) return null
  return gesamtbetrag - bereitsGezahlt
}

// Wie viele monatliche Zuführungen bis einschließlich `bisMonat` in den Topf
// geflossen sind. Der Monat, in dem ein Bestand eingetragen wurde, zählt nicht
// mit: Seine Überweisung steckt schon im eingetragenen Kontostand.
function anzahlZufuehrungen(topf, bisMonat) {
  const [jahrA, monatA] = (topf.bestand_ab ?? topf.erstellt_am).split('-').map(Number)
  const [jahrB, monatB] = bisMonat.split('-').map(Number)
  const monate = jahrB * 12 + monatB - (jahrA * 12 + monatA)
  return Math.max(0, topf.bestand_ab ? monate : monate + 1)
}

const aufCent = (zahl) => Math.round(zahl * 100) / 100

// Bestand eines Rücklagentopfs: eingetragener Bestand plus Zuführungen seither
// (virtuell berechnet, nicht als einzelne Buchungen gespeichert) abzüglich der
// gegen den Topf gebuchten Ausgaben (Abschnitt 5). Buchungen bis zum Tag des
// eingetragenen Bestands sind darin schon enthalten.
export function ruecklagenBestand({ topf, bisMonat, buchungen }) {
  const entnahmen = buchungen
    .filter((b) => !topf.bestand_ab || b.datum > topf.bestand_ab)
    .reduce((s, b) => s + Math.abs(Number(b.betrag)), 0)
  return aufCent(
    Number(topf.anfangsbestand ?? 0) +
      anzahlZufuehrungen(topf, bisMonat) * Number(topf.monatliche_zufuehrung) -
      entnahmen
  )
}

// Eine geänderte Zuführung gilt ab dem nächsten Monat. Damit der heutige
// Bestand gleich bleibt, gleicht der Anfangsbestand die Differenz der schon
// gezählten Monate aus.
export function anfangsbestandNachAenderung({ topf, bisMonat, neueZufuehrung }) {
  return aufCent(
    Number(topf.anfangsbestand ?? 0) +
      anzahlZufuehrungen(topf, bisMonat) * (Number(topf.monatliche_zufuehrung) - neueZufuehrung)
  )
}

// Reine Informationszahl auf Wunsch der Nutzerin, keine Budgetlogik: Fixkosten-
// /Sparraten-Positionen und variable Kategorien werden nach ihrer (optionalen)
// Gruppe zusammengezählt, damit die Gesamtkosten eines Lebensbereichs (z. B.
// "Gesundheit" aus Versicherung plus Zuzahlungen) an einer Stelle sichtbar
// sind. Bewusst ohne Balken, Ampel oder Hochrechnung — das würde die
// Aussagekraft der echten, rein variablen Budgetbalken verwässern (Abschnitt
// 3: "Fixkosten werden abgezogen, nicht budgetiert"). Positionen ohne
// hinterlegte Gruppe fließen hier nicht ein.
export function summeJeGruppe({ fixkostenPositionen, variableKategorien, ausgabenJeKategorie, monat }) {
  const summen = {}

  for (const posten of fixkostenPositionen ?? []) {
    if (!posten.aktiv || posten.kategorien?.art === 'einnahme') continue
    const gruppe = posten.kategorien?.gruppe
    if (!gruppe) continue
    const betrag = faelligerBetrag(posten, monat)
    summen[gruppe] = (summen[gruppe] ?? 0) + betrag
  }

  for (const kategorie of variableKategorien ?? []) {
    const gruppe = kategorie.gruppe
    if (!gruppe) continue
    const ist = ausgabenJeKategorie[kategorie.id] ?? 0
    summen[gruppe] = (summen[gruppe] ?? 0) + ist
  }

  return summen
}

// Verfügbares Monatsbudget (Abschnitt 6): Einnahmen abzüglich Fixkosten,
// Sparraten und Rücklagenzuführung — die Formel, die oben in der Übersicht
// und im Planungsbildschirm verwendet wird.
export function verfuegbaresMonatsbudget({ einnahmen, fixkosten, sparraten, ruecklagenZufuehrung }) {
  return einnahmen - fixkosten - sparraten - ruecklagenZufuehrung
}
