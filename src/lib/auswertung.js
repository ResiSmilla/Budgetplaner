import { supabase } from './supabase'
import { alleZeilen } from './seitenweise'
import { buchungenJeRuecklage } from './buchungen'
import { kategorienLaden } from './kategorien'
import { ruecklagenLaden, spaltenPruefen } from './ruecklagen'

export async function auswertungLaden(jahr) {
  const [buchungen, kategorien, toepfe] = await Promise.all([
    alleZeilen(() =>
      supabase
        .from('buchungen')
        .select('id, datum, betrag, kategorie_id, ruecklage_id')
        .eq('status', 'ist')
        .gte('datum', `${jahr}-01-01`)
        .lte('datum', `${jahr}-12-31`)
    ),
    kategorienLaden({ nurAktiv: false }),
    ruecklagenLaden(),
  ])
  return { jahr, buchungen, kategorien, toepfe }
}

export async function vermoegenLaden() {
  const [eintraege, toepfe, topfBuchungen] = await Promise.all([
    alleZeilen(() => supabase.from('vermoegen').select('*')),
    ruecklagenLaden(),
    buchungenJeRuecklage(),
  ])
  return { eintraege, toepfe, topfBuchungen }
}

// Ein Wert je Position und Monat; ein vorhandener wird überschrieben.
export async function vermoegenSpeichern({ position, monat, wert }) {
  const { error } = await supabase
    .from('vermoegen')
    .upsert({ position, monat, wert }, { onConflict: 'nutzer_id,monat,position' })
  if (error) throw error
}

export async function vermoegenLoeschen(id) {
  const { error } = await supabase.from('vermoegen').delete().eq('id', id)
  if (error) throw error
}

export async function sparzieleLaden() {
  const [ziele, toepfe, topfBuchungen] = await Promise.all([
    supabase
      .from('sparziele')
      .select('*')
      .order('name')
      .then(({ data, error }) => {
        if (error) throw error
        return data
      }),
    ruecklagenLaden(),
    buchungenJeRuecklage(),
  ])
  return { ziele, toepfe, topfBuchungen }
}

export async function sparzielSpeichern(id, werte) {
  const { error } = id
    ? await supabase.from('sparziele').update(werte).eq('id', id)
    : await supabase.from('sparziele').insert(werte)
  spaltenPruefen(error)
}

export async function sparzielLoeschen(id) {
  const { error } = await supabase.from('sparziele').delete().eq('id', id)
  if (error) throw error
}
