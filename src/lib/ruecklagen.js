import { supabase } from './supabase'

export async function ruecklagenLaden() {
  const { data, error } = await supabase
    .from('ruecklagen')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw error
  return data
}

// Schlägt fehl, solange der einmalige SQL-Schritt für "Bestand heute" fehlt.
function pruefen(error) {
  if (error?.code === 'PGRST204') {
    throw new Error(
      'In Supabase fehlt noch der einmalige Einrichtungsschritt für „Bestand heute“. Es wurde nichts gespeichert.'
    )
  }
  if (error) throw error
}

export async function ruecklageErstellen(werte) {
  const { data, error } = await supabase.from('ruecklagen').insert(werte).select().single()
  pruefen(error)
  return data
}

export async function ruecklageAktualisieren(id, aenderungen) {
  const { data, error } = await supabase
    .from('ruecklagen')
    .update(aenderungen)
    .eq('id', id)
    .select()
    .single()
  pruefen(error)
  return data
}
