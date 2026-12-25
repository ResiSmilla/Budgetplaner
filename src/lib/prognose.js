import { supabase } from './supabase'
import { alleZeilen } from './seitenweise'
import { summeGezahltJeKategorie } from './buchungen'
import { budgetsDesMonatsLaden } from './budgets'
import { fixkostenAutomatischBuchen, fixkostenLaden } from './fixkosten'
import { kategorienLaden } from './kategorien'
import { ruecklagenLaden } from './ruecklagen'
import { heuteAlsIso, monatAlsIso, zuIsoDatum } from '../logik/format'

// Der Startwert liegt in der Tabelle konten, in genau einer Zeile mit diesem
// Namen. Stichtag ist der Tag der letzten Änderung (aktualisiert_am), deshalb
// braucht es keine zusätzliche Spalte.
const KONTO_NAME = 'Frei verfügbares Geld'

export async function prognoseDatenLaden() {
  // Erst fällige Fixkosten buchen, sonst könnten sie je nach Reihenfolge der
  // Antworten doppelt oder gar nicht zählen.
  await fixkostenAutomatischBuchen()

  const [konto, positionen, ruecklagen, kategorien, budgets, einmalzahlungen] = await Promise.all([
    startwertLaden(),
    fixkostenLaden({ nurAktiv: true }),
    ruecklagenLaden(),
    kategorienLaden({ nurAktiv: true, arten: ['variabel', 'einnahme'] }),
    budgetsDesMonatsLaden(monatAlsIso()),
    alleZeilen(() => supabase.from('buchungen').select('*').eq('status', 'geplant')),
  ])

  const stichtag = konto ? zuIsoDatum(new Date(konto.aktualisiert_am)) : heuteAlsIso()
  const monatsanfang = `${monatAlsIso()}-01`
  const ab = stichtag < monatsanfang ? stichtag : monatsanfang

  const [buchungen, gezahltJeKategorie] = await Promise.all([
    alleZeilen(() =>
      supabase
        .from('buchungen')
        .select('id, datum, betrag, kategorie_id, ruecklage_id')
        .eq('status', 'ist')
        .gte('datum', ab)
    ),
    summeGezahltJeKategorie(
      positionen.filter((p) => p.gesamtbetrag != null).map((p) => p.kategorie_id)
    ),
  ])

  return {
    konto,
    startsaldo: konto ? Number(konto.startsaldo) : null,
    stichtag,
    heute: heuteAlsIso(),
    buchungen,
    positionen,
    gezahltJeKategorie,
    ruecklagen,
    kategorien,
    budgets,
    einmalzahlungen: einmalzahlungen.sort((a, b) => a.datum.localeCompare(b.datum)),
  }
}

async function startwertLaden() {
  const { data, error } = await supabase
    .from('konten')
    .select('*')
    .eq('name', KONTO_NAME)
    .order('erstellt_am')
    .limit(1)
  if (error) throw error
  return data[0] ?? null
}

export async function startwertSpeichern(betrag) {
  const konto = await startwertLaden()
  const { error } = konto
    ? await supabase.from('konten').update({ startsaldo: betrag }).eq('id', konto.id)
    : await supabase.from('konten').insert({ name: KONTO_NAME, startsaldo: betrag })
  if (error) throw error
}

// Geplante Einmalzahlung: eine Buchung mit status "geplant" (Abschnitt 5). Sie
// fließt nur in die Prognose, alle anderen Bildschirme zählen nur "ist".
export async function einmalzahlungSpeichern({ id, bezeichnung, monat, betrag, istEinnahme }) {
  const zeile = {
    datum: `${monat}-01`,
    betrag: istEinnahme ? betrag : -betrag,
    art: istEinnahme ? 'einnahme' : 'ausgabe',
    status: 'geplant',
    notiz: bezeichnung,
  }
  const { error } = id
    ? await supabase.from('buchungen').update(zeile).eq('id', id)
    : await supabase.from('buchungen').insert(zeile)
  if (error) throw error
}
