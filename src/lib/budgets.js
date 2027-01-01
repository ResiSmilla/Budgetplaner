import { supabase } from './supabase'
import { alleZeilen } from './seitenweise'

// Alle Budgets aller Monate, für Bildschirme mit Blick in die Zukunft. Welches
// in einem Monat gilt, entscheidet budgetImMonat in logik/budget.js.
export async function budgetsLaden() {
  return alleZeilen(() => supabase.from('budgets').select('*'))
}

// Lädt die in einem Monat geltenden Budgets als Zuordnung { kategorie_id: betrag }.
// Ein Budget gilt weiter, bis ein neues gesetzt wird (Wunsch der Nutzerin):
// Es zählt also je Kategorie der jüngste Eintrag bis zu diesem Monat.
export async function budgetsDesMonatsLaden(monat) {
  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .lte('monat', monat)
    .order('monat', { ascending: false })
  if (error) throw error

  const zuordnung = {}
  for (const zeile of data) {
    zuordnung[zeile.kategorie_id] ??= Number(zeile.betrag)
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
