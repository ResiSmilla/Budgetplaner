import { supabase } from './supabase'
import { heuteAlsIso } from '../logik/format'
import { betragImMonat, naechsterTermin } from '../logik/budget'
import { summeGezahltJeKategorie } from './buchungen'

// Lädt alle Fixkosten-/Sparraten-Positionen samt ihrer zeitlich gültigen
// Beträge (fixbetraege) und der verknüpften Kategorie (für Name und Art:
// "fix" oder "sparen") in einer einzigen Abfrage.
export async function fixkostenLaden({ nurAktiv = true } = {}) {
  let query = supabase
    .from('fixkosten')
    .select('*, kategorien(name, art, gruppe), fixbetraege(*)')
    .order('name', { ascending: true })

  if (nurAktiv) {
    query = query.eq('aktiv', true)
  }

  const { data, error } = await query
  if (error) throw error
  return data
}

export async function fixkostenErstellen({
  name,
  kategorieId,
  rhythmus,
  naechsteFaelligkeit,
  laeuftVon,
  laeuftBis,
  gesamtbetrag,
  anfangsbetrag,
}) {
  const { data, error } = await supabase
    .from('fixkosten')
    .insert({
      name,
      kategorie_id: kategorieId,
      rhythmus,
      naechste_faelligkeit: naechsteFaelligkeit,
      laeuft_von: laeuftVon || null,
      laeuft_bis: laeuftBis || null,
      gesamtbetrag: gesamtbetrag ?? null,
    })
    .select()
    .single()
  if (error) throw error

  // Der Startbetrag gilt rückwirkend ab dem aktuellen Monat, damit sofort
  // etwas Gültiges hinterlegt ist.
  await fixbetragErstellen({
    fixkostenId: data.id,
    gueltigAb: heuteAlsIso().slice(0, 7),
    betrag: anfangsbetrag,
  })

  return data
}

export async function fixkostenAktualisieren(id, aenderungen) {
  const { data, error } = await supabase
    .from('fixkosten')
    .update(aenderungen)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

// Löscht eine Position endgültig. Ihre hinterlegten Beträge löscht die Datenbank
// mit (on delete cascade). Bereits erzeugte Buchungen hängen an der Kategorie,
// nicht an der Position, und bleiben daher erhalten.
export async function fixkostenLoeschen(id) {
  const { error } = await supabase.from('fixkosten').delete().eq('id', id)
  if (error) throw error
}

// Neuer, ab einem Monat gültiger Betrag (z. B. bei einer Mieterhöhung oder
// einer neuen Finanzierungsrate). Überschreibt einen Eintrag für denselben
// Monat, falls schon einer existiert (eindeutig je fixkosten_id + gueltig_ab).
export async function fixbetragErstellen({ fixkostenId, gueltigAb, betrag, bemerkung }) {
  const { data, error } = await supabase
    .from('fixbetraege')
    .upsert(
      { fixkosten_id: fixkostenId, gueltig_ab: gueltigAb, betrag, bemerkung: bemerkung || null },
      { onConflict: 'fixkosten_id,gueltig_ab' }
    )
    .select()
    .single()
  if (error) throw error
  return data
}

export async function fixbetragAktualisieren(id, { gueltigAb, betrag, bemerkung }) {
  const { error } = await supabase
    .from('fixbetraege')
    .update({ gueltig_ab: gueltigAb, betrag, bemerkung: bemerkung || null })
    .eq('id', id)
  if (error?.code === '23505') {
    throw new Error('Für diesen Monat gibt es schon einen Betrag. Bitte dort ändern.')
  }
  if (error) throw error
}

export async function fixbetragLoeschen(id) {
  const { error } = await supabase.from('fixbetraege').delete().eq('id', id)
  if (error) throw error
}

// Läuft bereits ein Durchgang, wird er geteilt statt ein zweites Mal gestartet
// (App-Start und Prognose rufen ihn beide auf). Sonst gäbe es doppelte Buchungen.
let laufenderDurchgang = null
export function fixkostenAutomatischBuchen() {
  laufenderDurchgang ??= faelligeBuchen().finally(() => {
    laufenderDurchgang = null
  })
  return laufenderDurchgang
}

// Prüft beim Start der App, ob Fixkosten-Positionen fällig sind, und erzeugt
// dafür automatisch Buchungen (Abschnitt 10, Ausbaustufe 4: "automatische
// Buchungserzeugung"). Läuft still im Hintergrund, ohne Rückfrage.
async function faelligeBuchen() {
  const heute = heuteAlsIso()
  const { data: faellige, error } = await supabase
    .from('fixkosten')
    .select('*, kategorien(art), fixbetraege(*)')
    .eq('aktiv', true)
    .not('naechste_faelligkeit', 'is', null)
    .lte('naechste_faelligkeit', heute)
  if (error) throw error

  // Positionen mit Gesamtbetrag (private Schulden) enden von selbst, sobald
  // alles zurückgezahlt ist.
  const gezahlt = await summeGezahltJeKategorie(
    faellige.filter((p) => p.gesamtbetrag != null && p.kategorie_id).map((p) => p.kategorie_id)
  )

  const schonGebucht = await monateMitEinnahme(
    faellige.filter((p) => p.kategorien?.art === 'einnahme')
  )

  for (const posten of faellige) {
    if (!posten.kategorie_id) continue // ohne Kategorie keine sinnvolle Buchung
    const istEinnahme = posten.kategorien?.art === 'einnahme'

    let faelligkeit = posten.naechste_faelligkeit
    let offen =
      posten.gesamtbetrag != null
        ? Number(posten.gesamtbetrag) - (gezahlt[posten.kategorie_id] ?? 0)
        : Infinity
    const neueBuchungen = []

    while (faelligkeit && faelligkeit <= heute) {
      const monat = faelligkeit.slice(0, 7)
      const rate = betragImMonat(posten.fixbetraege, monat, posten.laeuft_von, posten.laeuft_bis)
      const betrag = Math.round(Math.min(rate, offen) * 100) / 100
      if (betrag > 0 && !schonGebucht.has(`${posten.kategorie_id}|${monat}`)) {
        offen -= betrag
        neueBuchungen.push({
          datum: faelligkeit,
          betrag: istEinnahme ? betrag : -betrag,
          kategorie_id: posten.kategorie_id,
          status: 'ist',
          quelle: 'fixkosten',
          art: istEinnahme ? 'einnahme' : 'ausgabe',
        })
      }
      faelligkeit = naechsterTermin(faelligkeit, posten.rhythmus)
    }

    if (neueBuchungen.length > 0) {
      const { error: insertError } = await supabase.from('buchungen').insert(neueBuchungen)
      if (insertError) throw insertError
    }

    const { error: updateError } = await supabase
      .from('fixkosten')
      .update({ naechste_faelligkeit: faelligkeit })
      .eq('id', posten.id)
    if (updateError) throw updateError
  }
}

// Monate, in denen für diese Einnahmen schon etwas gebucht ist, als
// "Kategorie|YYYY-MM". Hat die Nutzerin ihr Gehalt selbst eingetragen, darf es
// nicht ein zweites Mal gebucht werden.
async function monateMitEinnahme(positionen) {
  if (positionen.length === 0) return new Set()
  const ab = positionen.map((p) => p.naechste_faelligkeit.slice(0, 7)).sort()[0]
  const { data, error } = await supabase
    .from('buchungen')
    .select('kategorie_id, datum')
    .eq('status', 'ist')
    .in(
      'kategorie_id',
      positionen.map((p) => p.kategorie_id)
    )
    .gte('datum', `${ab}-01`)
  if (error) throw error
  return new Set(data.map((b) => `${b.kategorie_id}|${b.datum.slice(0, 7)}`))
}
