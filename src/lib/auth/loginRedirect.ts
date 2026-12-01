/** Parameterne Supabase legger i adressen når Google-innloggingen avbrytes eller feiler. */
const OAUTH_ERROR_PARAMS = ['error', 'error_code', 'error_description']

type LocationLike = { pathname: string; search: string; hash: string }

/**
 * Hvor innloggingen skal sende brukeren tilbake, når en beskyttet side ble åpnet uten innlogging.
 *
 * Avbryter man hos Google, sender Supabase en tilbake til siden man kom fra med ?error=… i adressen.
 * Feilparameterne tas ut av «tilbake til»-stien (ellers blir de med til neste forsøk) og meldes
 * i stedet som `hadAuthError`, så innloggingssiden kan vise en fast tekst. Teksten fra adressen
 * vises aldri, siden hvem som helst kan lage en lenke med egen tekst.
 */
export function loginRedirectFor(location: LocationLike): { from: string; hadAuthError: boolean } {
  const params = new URLSearchParams(location.search)
  const hadAuthError = params.has('error')
  OAUTH_ERROR_PARAMS.forEach((name) => params.delete(name))

  const query = params.toString()
  return { from: `${location.pathname}${query ? `?${query}` : ''}${location.hash}`, hadAuthError }
}
