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
