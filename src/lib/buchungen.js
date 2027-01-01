import { supabase } from './supabase'
import { alleZeilen } from './seitenweise'
import { heuteAlsIso, monatsspanneIso } from '../logik/format'

export async function buchungenDesMonatsLaden(kategorieId, datum = new Date()) {
  const { von, bis } = monatsspanneIso(datum)
  const { data, error } = await supabase
    .from('buchungen')
    .select('*')
    .eq('kategorie_id', kategorieId)
    .eq('status', 'ist')
    .gte('datum', von)
    .lte('datum', bis)
    .order('datum', { ascending: false })
    .order('erstellt_am', { ascending: false })
  if (error) throw error
  return data
}

// Für die Übersichtsseite (Ausbaustufe 3): in einer einzigen Abfrage sowohl
// die Ist-Ausgaben als auch die Einnahmen des Monats je Kategorie
// ermitteln, statt für jede Kategorie einzeln nachzufragen.
export async function summenJeKategorieDesMonats(datum = new Date()) {
  const { von, bis } = monatsspanneIso(datum)
  const { data, error } = await supabase
    .from('buchungen')
    .select('kategorie_id, ruecklage_id, betrag, art')
    .eq('status', 'ist')
    .gte('datum', von)
    .lte('datum', bis)
  if (error) throw error

  const ausgabenJeKategorie = {}
  const ausgabenJeTopf = {}
  const einnahmenJeKategorie = {}
  for (const zeile of data) {
    if (zeile.art === 'einnahme') {
      einnahmenJeKategorie[zeile.kategorie_id] =
        (einnahmenJeKategorie[zeile.kategorie_id] ?? 0) + Number(zeile.betrag)
      continue
    }
    if (zeile.ruecklage_id) {
      ausgabenJeTopf[zeile.ruecklage_id] =
        (ausgabenJeTopf[zeile.ruecklage_id] ?? 0) + Math.abs(Number(zeile.betrag))
      continue
    }
    if (!zeile.kategorie_id) continue
    ausgabenJeKategorie[zeile.kategorie_id] =
      (ausgabenJeKategorie[zeile.kategorie_id] ?? 0) + Math.abs(Number(zeile.betrag))
  }
  return { ausgabenJeKategorie, ausgabenJeTopf, einnahmenJeKategorie }
}

// Für die Übersicht "Letzte Buchungen" auf dem Buchungen-Bildschirm (Wunsch
// der Nutzerin: nach Erinnerung "kreuz und quer" erfasste Ausgaben gegen den
// Kontoauszug abgleichen können, ohne jede Kategorie einzeln aufzurufen).
// Zeigt die zuletzt *erfassten* Buchungen über alle Kategorien und
// Rücklagentöpfe hinweg, inklusive Namen per Verknüpfung.
export async function letzteBuchungenLaden(limit = 10) {
  const { data, error } = await supabase
    .from('buchungen')
    .select('*, kategorien(id, name, art), ruecklagen(name)')
    .eq('status', 'ist')
    .order('erstellt_am', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

// Für die "zuletzt genutzt"-Reihenfolge der Kategorie-Chips in der
// Schnellerfassung: die letzten Buchungen ansehen und doppelte Kategorien
// herausfiltern, statt extra Datenbank-Funktionalität dafür zu bauen.
export async function zuletztGenutzteKategorieIds(limit = 8) {
  const { data, error } = await supabase
    .from('buchungen')
    .select('kategorie_id')
    .eq('status', 'ist')
    .not('kategorie_id', 'is', null)
    .order('erstellt_am', { ascending: false })
    .limit(50)
  if (error) throw error

  const gesehen = new Set()
  const ergebnis = []
  for (const zeile of data) {
    if (!gesehen.has(zeile.kategorie_id)) {
      gesehen.add(zeile.kategorie_id)
      ergebnis.push(zeile.kategorie_id)
    }
    if (ergebnis.length >= limit) break
  }
  return ergebnis
}

// Das Vorzeichen und buchungen.art ergeben sich aus der Art der gewählten
// Kategorie (oder daraus, dass gegen einen Rücklagentopf statt einer
// Kategorie gebucht wird), nicht aus einer manuellen Eingabe — so tippt man
// immer eine normale, positive Zahl. Seit Ausbaustufe 4 ist in der
// Erfassungsmaske ein Topf genauso auswählbar wie eine Kategorie (Abschnitt
// 5): dann ist kategorie_id leer und ruecklage_id gesetzt.
function vorzeichenFuerZiel({ kategorie, ruecklage }, betragAbsolut) {
  if (ruecklage) {
    return {
      betrag: -Math.abs(betragAbsolut),
      art: 'ausgabe',
      kategorie_id: null,
      ruecklage_id: ruecklage.id,
    }
  }
  if (kategorie.art === 'einnahme') {
    return {
      betrag: Math.abs(betragAbsolut),
      art: 'einnahme',
      kategorie_id: kategorie.id,
      ruecklage_id: null,
    }
  }
  return {
    betrag: -Math.abs(betragAbsolut),
    art: 'ausgabe',
    kategorie_id: kategorie.id,
    ruecklage_id: null,
  }
}

export async function buchungErstellen({ betrag, kategorie, ruecklage, datum, notiz, stichwoerter }) {
  const vorzeichen = vorzeichenFuerZiel({ kategorie, ruecklage }, betrag)

  const { data, error } = await supabase
    .from('buchungen')
    .insert({
      datum: datum || heuteAlsIso(),
      ...vorzeichen,
      notiz: notiz || null,
      stichwoerter: stichwoerter && stichwoerter.length > 0 ? stichwoerter : [],
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function buchungAktualisieren(
  id,
  { betrag, kategorie, ruecklage, datum, notiz, stichwoerter }
) {
  const vorzeichen = vorzeichenFuerZiel({ kategorie, ruecklage }, betrag)

  const { data, error } = await supabase
    .from('buchungen')
    .update({
      datum,
      ...vorzeichen,
      notiz: notiz || null,
      stichwoerter: stichwoerter && stichwoerter.length > 0 ? stichwoerter : [],
    })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function buchungLoeschen(id) {
  const { error } = await supabase.from('buchungen').delete().eq('id', id)
  if (error) throw error
}

// Alle Buchungen gegen einen Rücklagentopf (nicht nur der laufende Monat,
// da der Bestand sich über die gesamte Lebensdauer des Topfs ansammelt).
export async function buchungenDerRuecklageLaden(ruecklageId) {
  const { data, error } = await supabase
    .from('buchungen')
    .select('*')
    .eq('ruecklage_id', ruecklageId)
    .eq('status', 'ist')
    .order('datum', { ascending: false })
    .order('erstellt_am', { ascending: false })
  if (error) throw error
  return data
}

// Bereits gezahlte Summe je Kategorie, für die Restschuld (Abschnitt 6). Zählt
// automatische Raten und von Hand gebuchte Sonderzahlungen. Einnahmen bleiben
// außen vor.
export async function summeGezahltJeKategorie(kategorieIds) {
  if (kategorieIds.length === 0) return {}
  const zeilen = await alleZeilen(() =>
    supabase
      .from('buchungen')
      .select('id, kategorie_id, betrag')
      .eq('status', 'ist')
      .eq('art', 'ausgabe')
      .in('kategorie_id', kategorieIds)
  )
  const summen = {}
  for (const zeile of zeilen) {
    summen[zeile.kategorie_id] = (summen[zeile.kategorie_id] ?? 0) + Math.abs(Number(zeile.betrag))
  }
  return summen
}

// Alle Buchungen gegen Rücklagentöpfe, je Topf gesammelt, für die
// Bestandsanzeige in der Übersicht (eine Abfrage statt einer je Topf).
export async function buchungenJeRuecklage() {
  const zeilen = await alleZeilen(() =>
    supabase
      .from('buchungen')
      .select('id, ruecklage_id, datum, betrag')
      .eq('status', 'ist')
      .not('ruecklage_id', 'is', null)
  )
  const jeTopf = {}
  for (const zeile of zeilen) (jeTopf[zeile.ruecklage_id] ??= []).push(zeile)
  return jeTopf
}
