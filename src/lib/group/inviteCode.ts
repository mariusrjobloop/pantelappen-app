/**
 * Invitasjonskoder har 8 tegn fra et alfabet uten 0/O/1/I, som ikke kan forveksles.
 * Samme regel som CHECK-regelen på groups.invite_code i databasen.
 */
export const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/

/**
 * Gjør det brukeren skrev eller limte inn om til en kode, eller null hvis den ikke er gyldig.
 * Godtar små bokstaver, mellomrom og bindestrek («abcd-2345» → «ABCD2345»).
 * Alt annet avvises før det sendes til databasen (som sjekker på nytt).
 */
export function normalizeInviteCode(input: string | null | undefined): string | null {
  if (typeof input !== 'string') return null
  const code = input.replace(/[\s-]/g, '').toUpperCase()
  return INVITE_CODE_PATTERN.test(code) ? code : null
}

/** «ABCD2345» → «ABCD-2345», lettere å lese opp og skrive av. normalizeInviteCode godtar begge. */
export function formatInviteCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

/** Adressen som deles. Koden er allerede gyldig (kommer fra databasen), så den trenger ingen escaping. */
export function inviteLinkFor(origin: string, code: string): string {
  return `${origin}/bli-med/${code}`
}
