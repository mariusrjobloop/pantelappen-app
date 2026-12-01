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

  const signInWithGoogle = useCallback(async (returnTo?: string): Promise<SignInResult> => {
    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: 'google',
      // Bare interne stier, så innloggingen ikke kan brukes til å sende noen videre til et annet domene.
      // Supabase sjekker i tillegg adressen mot «Redirect URLs» i dashboardet.
      options: {
        redirectTo: `${window.location.origin}${safeReturnPath(returnTo)}`,
        // Vis alltid Googles kontovelger. Ellers logges man rett inn med kontoen nettleseren
        // allerede er logget inn med, og kan ikke bytte (f.eks. mellom skolekonto og privat konto).
        queryParams: { prompt: 'select_account' },
      },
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
      signInWithGoogle,
      signOut,
    }),
    [session, signInWithGoogle, signOut],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
