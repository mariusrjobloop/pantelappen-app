import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import { AuthContext, type AuthState } from '../lib/auth/AuthContext'
import { GroupContext, type GroupState } from '../lib/group/GroupContext'
import { canWriteRole, isOwnerRole } from '../lib/group/roles'
import type { MemberGroup } from '../types/models'

/** Kassen testene bruker som standard. */
export const testGroup: MemberGroup = { id: 'kasse-1', name: '7B', invite_code: 'ABCD2345', role: 'owner' }

/** Innlogging uten Supabase. null = logget ut. */
export function makeAuthState(userId: string | null, overrides: Partial<AuthState> = {}): AuthState {
  return {
    status: userId ? 'signedIn' : 'signedOut',
    user: userId ? ({ id: userId, email: `${userId}@test.invalid` } as User) : null,
    signIn: async () => ({ ok: true }),
    signInWithGoogle: async () => ({ ok: true }),
    signOut: async () => {},
    ...overrides,
  }
}

/** Kassetilstand uten Supabase. Rolle, canWrite og isOwner følger activeGroup. */
export function makeGroupState(overrides: Partial<GroupState> = {}): GroupState {
  const activeGroup = overrides.activeGroup === undefined ? testGroup : overrides.activeGroup
  const role = activeGroup?.role ?? null
  return {
    status: 'ready',
    error: null,
    groups: activeGroup ? [activeGroup] : [],
    activeGroup,
    role,
    canWrite: canWriteRole(role),
    isOwner: isOwnerRole(role),
    setActiveGroupId: () => {},
    refetch: () => {},
    ...overrides,
  }
}

type WrapperOptions = {
  auth?: AuthState
  /** Fast kassetilstand. Utelat for å bruke en ekte provider (sendes inn som `groupProvider`). */
  group?: GroupState
  /** F.eks. den ekte GroupProvider, når den selv skal testes. */
  groupProvider?: (props: { children: ReactNode }) => ReactNode
}

/**
 * Lager en wrapper til render/renderHook med en fersk QueryClient
 * (uten nye forsøk, så feil vises med en gang) og testverdier i context.
 */
export function createWrapper({ auth = makeAuthState('bruker-1'), group, groupProvider: GroupProviderComponent }: WrapperOptions = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  function Wrapper({ children }: { children: ReactNode }) {
    const inner = GroupProviderComponent ? (
      <GroupProviderComponent>{children}</GroupProviderComponent>
    ) : (
      <GroupContext value={group ?? makeGroupState()}>{children}</GroupContext>
    )
    return (
      <QueryClientProvider client={queryClient}>
        <AuthContext value={auth}>{inner}</AuthContext>
      </QueryClientProvider>
    )
  }

  return { wrapper: Wrapper, queryClient }
}
