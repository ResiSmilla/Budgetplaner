import { supabase } from './supabase'

// arten: optionale Liste, z. B. ['variabel', 'einnahme'], um fix/sparen
// (Ausbaustufe 4) aus Listen auszublenden, die dafür noch nicht gebaut sind.
export async function kategorienLaden({ nurAktiv = true, arten } = {}) {
  let query = supabase
    .from('kategorien')
    .select('*')
    .order('sortierung', { ascending: true })
    .order('name', { ascending: true })

  if (nurAktiv) {
    query = query.eq('aktiv', true)
  }
  if (arten && arten.length > 0) {
    query = query.in('art', arten)
  }

  const { data, error } = await query
  if (error) throw error
  return data
}

export async function kategorieErstellen({ name, gruppe, art, sortierung }) {
  const { data, error } = await supabase
    .from('kategorien')
    .insert({
      name,
      gruppe: gruppe || null,
      art,
      sortierung: sortierung ?? 0,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function kategorieAktualisieren(id, aenderungen) {
  const { data, error } = await supabase
    .from('kategorien')
    .update(aenderungen)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

// Löscht eine Kategorie endgültig, samt ihren Budgets. Buchungen und Positionen
// der Planung halten sie fest (on delete restrict), damit nichts seine
// Zuordnung verliert. Das wird vorher geprüft, damit dann auch die Budgets
// stehen bleiben.
export async function kategorieLoeschen(id) {
  const zaehlen = async (tabelle) => {
    const { count, error } = await supabase
      .from(tabelle)
      .select('id', { count: 'exact', head: true })
      .eq('kategorie_id', id)
    if (error) throw error
    return count
  }
  const [buchungen, positionen] = await Promise.all([zaehlen('buchungen'), zaehlen('fixkosten')])
  const haengtDaran = [
    buchungen > 0 && `${buchungen} ${buchungen === 1 ? 'Buchung' : 'Buchungen'}`,
    positionen > 0 && `${positionen} ${positionen === 1 ? 'Position' : 'Positionen'} in der Planung`,
  ].filter(Boolean)
  if (haengtDaran.length > 0) {
    throw new Error(
      `Diese Kategorie wird noch verwendet: ${haengtDaran.join(' und ')}. Ordne sie zuerst einer anderen Kategorie zu, oder blende die Kategorie nur aus.`
    )
  }
  const { error: budgetFehler } = await supabase.from('budgets').delete().eq('kategorie_id', id)
  if (budgetFehler) throw budgetFehler
  const { error } = await supabase.from('kategorien').delete().eq('id', id)
  if (error) throw error
}
