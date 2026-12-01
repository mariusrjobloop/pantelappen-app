// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeSupabase } from '../../test/fakeSupabase'
import { useAuth } from '../../hooks/useAuth'
import { AuthProvider } from './AuthProvider'

vi.mock('../../lib/supabase', async () => (await import('../../test/fakeSupabase')).supabaseModuleMock)

beforeEach(() => fakeSupabase.reset())

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}

describe('signInWithGoogle', () => {
  it('ber Google vise kontovelgeren, så man kan bytte konto', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })
    await result.current.signInWithGoogle('/historikk')

    expect(fakeSupabase.argsOf('auth.signInWithOAuth')).toEqual([
      [
        {
          provider: 'google',
          options: {
            redirectTo: `${window.location.origin}/historikk`,
            queryParams: { prompt: 'select_account' },
          },
        },
      ],
    ])
  })

  it('sender aldri videre til et annet domene etter innloggingen', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })
    await result.current.signInWithGoogle('//evil.com')

    const [[options]] = fakeSupabase.argsOf('auth.signInWithOAuth') as [[{ options: { redirectTo: string } }]]
    expect(options.options.redirectTo).toBe(`${window.location.origin}/oversikt`)
  })
})
