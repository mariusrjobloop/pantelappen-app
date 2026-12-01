import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type InitialEntry } from 'react-router'
import { routes } from '../router'
import { createWrapper, makeAuthState, makeGroupState } from './contexts'
import type { AuthState } from '../lib/auth/AuthContext'
import type { GroupState } from '../lib/group/GroupContext'

type RenderRouteOptions = {
  /** Standard: innlogget som bruker-1. */
  auth?: AuthState
  /** Standard: eier av testkassen «7B». */
  group?: GroupState
}

/**
 * Tegner hele appen (de ekte rutene, vaktene og sidene) på en adresse, med faste
 * verdier for innlogging og kasse. Supabase må mockes i testfilen (se fakeSupabase.ts).
 */
export function renderRoute(entry: InitialEntry, { auth = makeAuthState('bruker-1'), group = makeGroupState() }: RenderRouteOptions = {}) {
  const { wrapper, queryClient } = createWrapper({ auth, group })
  const router = createMemoryRouter(routes, { initialEntries: [entry] })
  const utils = render(<RouterProvider router={router} />, { wrapper })
  return { ...utils, router, queryClient }
}
