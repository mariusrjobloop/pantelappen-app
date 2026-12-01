import { Navigate, Outlet, useLocation } from 'react-router'
import { LoadingMessage } from '../ui/LoadingMessage'
import { useAuth } from '../../hooks/useAuth'
import { loginRedirectFor } from '../../lib/auth/loginRedirect'
import { authText } from '../../lib/content/auth'

/** Tilstanden /logg-inn får med seg. Leses alltid gjennom safeReturnPath. */
export type LoginRedirectState = { from: string }

/**
 * Rutevakt: bare for innloggede. Andre sendes til /logg-inn og kommer tilbake hit etterpå.
 * Dette styrer bare hva som vises. Det er RLS i databasen som faktisk beskytter dataene.
 */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <LoadingMessage>{authText.checking}</LoadingMessage>

  if (status === 'signedOut') {
    const { from, hadAuthError } = loginRedirectFor(location)
    const state: LoginRedirectState = { from }
    return <Navigate to={hadAuthError ? '/logg-inn?error=google' : '/logg-inn'} state={state} replace />
  }

  return <Outlet />
}
