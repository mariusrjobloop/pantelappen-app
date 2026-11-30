import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthState, type SignInResult } from '../../lib/auth/AuthContext'
import { safeReturnPath } from '../../lib/auth/returnPath'
import { authText } from '../../lib/content/auth'
import { getSupabase, supabase } from '../../lib/supabase'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  // undefined = ikke sjekket ennå, null = ikke innlogget
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return

    void supabase.auth.getSession().then(({ data }) => setSession(data.session))

    // Viktig: ikke kall andre Supabase-metoder inne i denne callbacken (kan låse seg).
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const signIn = useCallback(async (email: string, password: string): Promise<SignInResult> => {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password })
    if (!error) return { ok: true }
    if (error.code === 'invalid_credentials') return { ok: false, error: authText.invalidCredentials }
    if (error.code === 'over_request_rate_limit') return { ok: false, error: authText.rateLimited }
    if (error.code === 'email_not_confirmed') return { ok: false, error: authText.emailNotConfirmed }
    return { ok: false, error: authText.genericError }
  }, [])

  const signInWithGoogle = useCallback(async (returnTo?: string): Promise<SignInResult> => {
    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: 'google',
      // Bare interne stier, så innloggingen ikke kan brukes til å sende noen videre til et annet domene.
      // Supabase sjekker i tillegg adressen mot «Redirect URLs» i dashboardet.
      options: { redirectTo: `${window.location.origin}${safeReturnPath(returnTo)}` },
    })
    if (error) return { ok: false, error: authText.googleStartError }
    return { ok: true }
  }, [])

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut()
    // Fjern alt som er hentet (kasser og tall), så neste bruker på samme maskin ikke ser det
    queryClient.clear()
  }, [queryClient])

  const value = useMemo<AuthState>(
    () => ({
      status: session === undefined ? 'loading' : session ? 'signedIn' : 'signedOut',
      user: session?.user ?? null,
      signIn,
      signInWithGoogle,
      signOut,
    }),
    [session, signIn, signInWithGoogle, signOut],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
