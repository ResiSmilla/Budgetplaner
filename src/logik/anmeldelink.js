// Deutet, was in das Anmeldefeld eingetragen wurde: den Zahlencode aus der
// Mail oder ersatzweise einen kopierten Anmeldelink der Form
// https://<projekt>.supabase.co/auth/v1/verify?token=…&type=magiclink&redirect_to=…
// Die Codelänge ist in Supabase einstellbar (6 bis 10 Ziffern).
export function anmeldungLesen(text, email) {
  const ziffern = text.replace(/[\s-]/g, '')
  if (/^\d{6,10}$/.test(ziffern)) {
    return { email: email.trim(), token: ziffern, type: 'email' }
  }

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
