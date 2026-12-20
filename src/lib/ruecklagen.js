import { supabase } from './supabase'

export async function ruecklagenLaden() {
  const { data, error } = await supabase
    .from('ruecklagen')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw error
  return data
}

export async function ruecklageErstellen({ name, monatlicheZufuehrung, zielbetrag }) {
  const { data, error } = await supabase
    .from('ruecklagen')
    .insert({
      name,
      monatliche_zufuehrung: monatlicheZufuehrung,
      zielbetrag: zielbetrag || null,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function ruecklageAktualisieren(id, aenderungen) {
  const { data, error } = await supabase
    .from('ruecklagen')
    .update(aenderungen)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}
