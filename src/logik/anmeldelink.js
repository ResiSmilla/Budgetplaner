// Holt aus einem kopierten Anmeldelink den einmaligen Schlüssel heraus.
// Der Link hat die Form
// https://<projekt>.supabase.co/auth/v1/verify?token=…&type=magiclink&redirect_to=…
export function anmeldelinkLesen(text) {
  const treffer = text.match(/https:\/\/\S+/)
  let adresse
  try {
    adresse = new URL(treffer?.[0].replaceAll('&amp;', '&'))
  } catch {
    return null
  }
  const token = adresse.searchParams.get('token')
  if (!token || !adresse.pathname.endsWith('/auth/v1/verify')) return null
  return { token_hash: token, type: adresse.searchParams.get('type') || 'magiclink' }
}
