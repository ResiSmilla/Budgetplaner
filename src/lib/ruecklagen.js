import { supabase } from './supabase'

export async function ruecklagenLaden() {
  const { data, error } = await supabase
    .from('ruecklagen')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw error
  return data
}

// Schlägt fehl, solange ein einmaliger SQL-Schritt noch nicht ausgeführt ist.
export function spaltenPruefen(error) {
  if (error?.code === 'PGRST204') {
    throw new Error(
      'In Supabase fehlt noch der einmalige Einrichtungsschritt (SQL-Datei). Es wurde nichts gespeichert.'
    )
  }
  if (error) throw error
}

export async function ruecklageErstellen(werte) {
  const { data, error } = await supabase.from('ruecklagen').insert(werte).select().single()
  spaltenPruefen(error)
  return data
}

export async function ruecklageAktualisieren(id, aenderungen) {
  const { data, error } = await supabase
    .from('ruecklagen')
    .update(aenderungen)
    .eq('id', id)
    .select()
    .single()
  spaltenPruefen(error)
  return data
}

// Buchungen halten ihren Topf fest (on delete restrict), damit keine Ausgabe
// ihre Zuordnung verliert.
export async function ruecklageLoeschen(id) {
  const { error } = await supabase.from('ruecklagen').delete().eq('id', id)
  if (error?.code === '23503') {
    throw new Error(
      'In diesem Topf liegen noch Buchungen. Tippe auf seinen Namen und verschiebe sie zuerst über „bearbeiten“ in einen anderen Topf.'
    )
  }
  if (error) throw error
}
