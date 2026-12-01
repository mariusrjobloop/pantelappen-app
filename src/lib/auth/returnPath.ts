/** Hvor man havner etter innlogging når ingen (gyldig) side er oppgitt. */
export const DEFAULT_RETURN_PATH = '/oversikt'

const MAX_LENGTH = 512
const PROBE_ORIGIN = 'https://pantebanken.invalid'

/**
 * Mellomrom, kontrolltegn og omvendt skråstrek. Nettlesere fjerner f.eks. tab og linjeskift
 * fra adresser og gjør «\» om til «/», så «/\t/evil.com» og «/\evil.com» blir «//evil.com».
 */
function hasUnsafeChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code <= 0x20 || code === 0x7f || code === 0x5c) return true
  }
  return false
}

/**
 * Gjør en «tilbake til»-verdi (fra router-state eller adressen) om til en trygg, intern sti.
 * Hindrer «open redirect»: alt som kan føre til et annet domene (//evil.com, /\evil.com,
 * https://…, javascript:…) gir standardsiden i stedet.
 */
export function safeReturnPath(from: unknown, fallback: string = DEFAULT_RETURN_PATH): string {
  if (typeof from !== 'string') return fallback
  if (from.length === 0 || from.length > MAX_LENGTH) return fallback
  if (!from.startsWith('/') || from.startsWith('//')) return fallback
  if (hasUnsafeChar(from)) return fallback

  // Siste sjekk: tolk stien slik en nettleser gjør, og krev at den blir på samme domene.
  let url: URL
  try {
    url = new URL(from, PROBE_ORIGIN)
  } catch {
    return fallback
  }
  if (url.origin !== PROBE_ORIGIN) return fallback

  return `${url.pathname}${url.search}${url.hash}`
}
