import { supabase } from './supabase'
import { heuteAlsIso } from '../logik/format'
import { betragImMonat, naechsterTermin } from '../logik/budget'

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
      gesamtbetrag: gesamtbetrag || null,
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

// Prüft beim Start der App, ob Fixkosten-Positionen fällig sind, und erzeugt
// dafür automatisch Buchungen (Abschnitt 10, Ausbaustufe 4: "automatische
// Buchungserzeugung"). Läuft still im Hintergrund, ohne Rückfrage.
export async function fixkostenAutomatischBuchen() {
  const heute = heuteAlsIso()
  const { data: faellige, error } = await supabase
    .from('fixkosten')
    .select('*, fixbetraege(*)')
    .eq('aktiv', true)
    .not('naechste_faelligkeit', 'is', null)
    .lte('naechste_faelligkeit', heute)
  if (error) throw error

  for (const posten of faellige) {
    if (!posten.kategorie_id) continue // ohne Kategorie keine sinnvolle Buchung

    let faelligkeit = posten.naechste_faelligkeit
    const neueBuchungen = []

    while (faelligkeit && faelligkeit <= heute) {
      const monat = faelligkeit.slice(0, 7)
      const betrag = betragImMonat(posten.fixbetraege, monat, posten.laeuft_von, posten.laeuft_bis)
      if (betrag > 0) {
        neueBuchungen.push({
          datum: faelligkeit,
          betrag: -Math.abs(betrag),
          kategorie_id: posten.kategorie_id,
          status: 'ist',
          quelle: 'fixkosten',
          art: 'ausgabe',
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
