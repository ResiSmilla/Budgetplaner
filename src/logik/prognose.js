// Ausbaustufe 7: Liquiditätsprognose (Abschnitt 6). Reine Rechenlogik ohne
// Datenbankzugriff. Nicht zu verwechseln mit der Hochrechnung in budget.js, die
// am Monatsende aufhört.
import { budgetImMonat, faelligerBetrag, monatAusIndex, monatsIndex, zufuehrungstag } from './budget.js'

const MINDESTMONATE = 36
const HOECHSTMONATE = 120

const summe = (liste, wert) => liste.reduce((s, x) => s + wert(x), 0)
const runden = (zahl) => Math.round(zahl * 100) / 100

// stichtag: Tag, an dem der Startwert eingetragen wurde (YYYY-MM-DD).
// buchungen: Ist-Buchungen mindestens ab Stichtag und ab Beginn des laufenden Monats.
// budgets: Einträge aller Monate, damit vorab geplante Änderungen mitzählen.
// einmalzahlungen: Buchungen mit status "geplant", Betrag mit Vorzeichen.
export function prognoseBerechnen({
  startsaldo,
  stichtag,
  heute,
  buchungen,
  positionen,
  gezahltJeKategorie,
  ruecklagen,
  kategorien,
  budgets,
  einmalzahlungen,
}) {
  const start = monatsIndex(heute)
  const stichtagMonat = monatsIndex(stichtag)

  const aktive = positionen.filter((p) => p.aktiv)
  const einkommen = aktive.filter((p) => p.kategorien?.art === 'einnahme')
  const sparraten = aktive.filter((p) => p.kategorien?.art === 'sparen')
  const fixkosten = aktive.filter((p) => p.kategorien?.art === 'fix')
  const variable = kategorien.filter((k) => k.art === 'variabel' && k.aktiv)

  // Zahlungen aus einem Rücklagentopf berühren das freie Geld nicht, sie sind
  // über die monatliche Zuführung schon abgezogen.
  const relevante = buchungen.filter((b) => !b.ruecklage_id)

  // Zuführungen sind keine Buchungen. Der Monat des Stichtags gilt als schon
  // überwiesen. Im laufenden Monat steht in der ersten Zeile, was noch kommt.
  // gebucht: nur Töpfe, deren Buchungstag schon erreicht ist (true) oder noch
  // kommt (false).
  const zufuehrung = (monat, gebucht) =>
    monat <= stichtagMonat
      ? 0
      : summe(ruecklagen, (r) =>
          monatsIndex(r.erstellt_am) <= monat &&
          zufuehrungstag(r, monatAusIndex(monat)) <= heute === gebucht
            ? Number(r.monatliche_zufuehrung || 0)
            : 0
        )
  let zugefuehrt = 0
  for (let m = stichtagMonat + 1; m <= start; m++) zugefuehrt += zufuehrung(m, true)

  const saldoHeute = runden(
    Number(startsaldo) +
      summe(
        relevante.filter((b) => b.datum > stichtag && b.datum <= heute),
        (b) => Number(b.betrag)
      ) -
      zugefuehrt
  )

  // Geplant ist mindestens der Planwert, bei Überschreitung das tatsächlich
  // Gebuchte. Was bis heute gebucht ist, steckt schon im Saldo und zählt nicht
  // noch einmal.
  const nochOffen = (plan, kategorieId, monat) => {
    const imMonat = relevante.filter(
      (b) => b.kategorie_id === kategorieId && monatsIndex(b.datum) === monat
    )
    const gebucht = Math.abs(summe(imMonat, (b) => Number(b.betrag)))
    const bisHeute = Math.abs(
      summe(
        imMonat.filter((b) => b.datum <= heute),
        (b) => Number(b.betrag)
      )
    )
    return Math.max(plan, gebucht) - bisHeute
  }

  // Buchungen mit Datum in der Zukunft, die zu keinem Planwert gehören.
  const planKategorien = new Set([
    ...variable.map((k) => k.id),
    ...einkommen.map((p) => p.kategorie_id),
  ])
  const vordatiert = relevante.filter(
    (b) => b.datum > heute && !planKategorien.has(b.kategorie_id)
  )

  const restschuld = {}
  for (const p of fixkosten.concat(sparraten)) {
    if (p.gesamtbetrag != null) {
      restschuld[p.id] = Math.max(
        0,
        runden(Number(p.gesamtbetrag) - (gezahltJeKategorie[p.kategorie_id] ?? 0))
      )
    }
  }
  const schuldenfrei = {}
  const rate = (p, monat) => {
    const betrag = faelligerBetrag(p, monatAusIndex(monat), { nurOffene: true })
    if (!(p.id in restschuld)) return betrag
    const gezahlt = Math.min(betrag, restschuld[p.id])
    restschuld[p.id] = runden(restschuld[p.id] - gezahlt)
    if (gezahlt > 0 && restschuld[p.id] === 0) schuldenfrei[p.id] = monatAusIndex(monat)
    return gezahlt
  }

  // Bis drei Monate nach dem letzten Enddatum, damit sichtbar wird, wie sich
  // der Wegfall einer Belastung auswirkt. Obergrenze zehn Jahre.
  const wunschEnde = Math.max(
    start + MINDESTMONATE,
    ...aktive.filter((p) => p.laeuft_bis).map((p) => monatsIndex(p.laeuft_bis) + 3)
  )
  const grenze = start + HOECHSTMONATE
  let ende = Math.min(wunschEnde, grenze)

  const zeilen = []
  let saldo = saldoHeute
  for (let m = start; m <= ende; m++) {
    const monat = monatAusIndex(m)
    const zeile = {
      monat,
      einnahmen: summe(einkommen, (p) =>
        nochOffen(faelligerBetrag(p, monat), p.kategorie_id, m)
      ),
      fixkosten: summe(fixkosten, (p) => rate(p, m)),
      sparraten: summe(sparraten, (p) => rate(p, m)),
      ruecklagen: zufuehrung(m, false),
      budgets: summe(variable, (k) => nochOffen(budgetImMonat(budgets, k.id, monat) ?? 0, k.id, m)),
      einmalig: summe(
        einmalzahlungen.concat(vordatiert).filter((b) => monatsIndex(b.datum) === m),
        (b) => Number(b.betrag)
      ),
    }
    saldo = runden(
      saldo +
        zeile.einnahmen -
        zeile.fixkosten -
        zeile.sparraten -
        zeile.ruecklagen -
        zeile.budgets +
        zeile.einmalig
    )
    zeilen.push({ ...zeile, saldo })
    // Läuft eine Rückzahlung noch, weiterrechnen, bis sie abgeschlossen ist.
    if (m === ende && ende < grenze) {
      const laeuftNoch = fixkosten
        .concat(sparraten)
        .some(
          (p) =>
            restschuld[p.id] > 0 &&
            !(p.laeuft_bis && monatsIndex(p.laeuft_bis) <= m) &&
            // Auch eine ausgesetzte Rate (0 €) zählt, wenn es später weitergeht.
            (faelligerBetrag({ ...p, naechste_faelligkeit: null }, monat) > 0 ||
              p.fixbetraege.some((b) => b.gueltig_ab > monat && Number(b.betrag) > 0))
        )
      const letztes = Math.max(0, ...Object.values(schuldenfrei).map(monatsIndex))
      if (laeuftNoch) ende += 1
      else if (letztes + 3 > ende) ende = Math.min(letztes + 3, grenze)
    }
  }

  const jahre = []
  for (const zeile of zeilen) {
    const jahr = zeile.monat.slice(0, 4)
    if (jahre.at(-1)?.jahr !== jahr) {
      jahre.push({
        jahr,
        zeilen: [],
        einnahmen: 0,
        fixkosten: 0,
        sparraten: 0,
        ruecklagen: 0,
        budgets: 0,
        einmalig: 0,
      })
    }
    const j = jahre.at(-1)
    j.zeilen.push(zeile)
    for (const spalte of ['einnahmen', 'fixkosten', 'sparraten', 'ruecklagen', 'budgets', 'einmalig']) {
      j[spalte] += zeile[spalte]
    }
    j.saldo = zeile.saldo
  }

  return {
    saldoHeute,
    zeilen,
    jahre,
    tiefpunkt: zeilen.reduce((tief, z) => (z.saldo < tief.saldo ? z : tief)),
    rueckzahlungen: fixkosten
      .concat(sparraten)
      .filter((p) => p.gesamtbetrag != null)
      .map((p) => ({ id: p.id, name: p.name, monat: schuldenfrei[p.id] ?? null, offen: restschuld[p.id] })),
    gekappt: wunschEnde > grenze,
  }
}
