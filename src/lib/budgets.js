import { supabase } from './supabase'

// Lädt alle Budgets eines Monats als Zuordnung { kategorie_id: betrag }, damit
// die Übersichtsseite sie bequem je Kategorie nachschlagen kann.
export async function budgetsDesMonatsLaden(monat) {
  const { data, error } = await supabase.from('budgets').select('*').eq('monat', monat)
  if (error) throw error

  const zuordnung = {}
  for (const zeile of data) {
    zuordnung[zeile.kategorie_id] = Number(zeile.betrag)
  }
  return zuordnung
}

// Legt das Budget einer Kategorie für einen Monat an oder überschreibt es
// (eindeutig je Monat und Kategorie, Abschnitt 5).
export async function budgetSetzen({ kategorieId, monat, betrag }) {
  const { data, error } = await supabase
    .from('budgets')
    .upsert(
      { kategorie_id: kategorieId, monat, betrag },
      { onConflict: 'kategorie_id,monat' }
    )
    .select()
    .single()
  if (error) throw error
  return data
}
