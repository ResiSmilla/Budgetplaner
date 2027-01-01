// Supabase liefert höchstens 1.000 Zeilen je Abfrage und kürzt längere
// Ergebnisse ohne Fehlermeldung. Wo über viele Buchungen summiert wird, muss
// deshalb seitenweise geladen werden. `abfrage` baut die Abfrage jedes Mal neu.
const SEITE = 1000

export async function alleZeilen(abfrage) {
  const zeilen = []
  for (;;) {
    const { data, error } = await abfrage()
      .order('id')
      .range(zeilen.length, zeilen.length + SEITE - 1)
    if (error) throw error
    zeilen.push(...data)
    if (data.length < SEITE) return zeilen
  }
}
