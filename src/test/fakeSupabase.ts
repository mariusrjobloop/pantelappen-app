/**
 * Falsk Supabase-klient for tester. Ingen nettverk: hvert kall i kjeden
 * (from, select, eq, insert …) lagres, og svaret er det testen har valgt.
 *
 * Bruk:
 *   vi.mock('../lib/supabase', async () => (await import('../test/fakeSupabase')).supabaseModuleMock)
 *   import { fakeSupabase } from '../test/fakeSupabase'
 */

export type RecordedCall = { method: string; args: unknown[] }
export type FakeResult = { data: unknown; error: { code?: string; message: string } | null }

const state: { calls: RecordedCall[]; result: FakeResult } = {
  calls: [],
  result: { data: [], error: null },
}

/** En kjede som godtar alle metoder og kan await-es (som PostgREST-byggeren). */
function queryBuilder(): object {
  const chain: object = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'then') {
          return (onFulfilled: (value: FakeResult) => unknown, onRejected?: (reason: unknown) => unknown) =>
            Promise.resolve(state.result).then(onFulfilled, onRejected)
        }
        return (...args: unknown[]) => {
          state.calls.push({ method: String(prop), args })
          return chain
        }
      },
    },
  )
  return chain
}

export const fakeSupabase = {
  /** Alle kall siden forrige reset(), i rekkefølge. */
  get calls(): readonly RecordedCall[] {
    return state.calls
  },
  /** Argumentene til alle kall med dette metodenavnet. */
  argsOf(method: string): unknown[][] {
    return state.calls.filter((call) => call.method === method).map((call) => call.args)
  },
  respondWith(result: FakeResult) {
    state.result = result
  },
  reset() {
    state.calls = []
    state.result = { data: [], error: null }
  },
  client: {
    from(table: string) {
      state.calls.push({ method: 'from', args: [table] })
      return queryBuilder()
    },
    rpc(fn: string, args?: unknown) {
      state.calls.push({ method: 'rpc', args: [fn, args] })
      return queryBuilder()
    },
    auth: {
      async signInWithOAuth(options: unknown) {
        state.calls.push({ method: 'auth.signInWithOAuth', args: [options] })
        return { data: {}, error: state.result.error }
      },
      async signOut() {
        state.calls.push({ method: 'auth.signOut', args: [] })
        return { error: null }
      },
    },
  },
}

/** Erstatter src/lib/supabase.ts i tester. */
export const supabaseModuleMock = {
  isSupabaseConfigured: true,
  supabase: null,
  getSupabase: () => fakeSupabase.client,
}
