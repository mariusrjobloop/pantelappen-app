// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GroupProvider } from './GroupProvider'
import { useActiveGroup } from '../../hooks/useActiveGroup'
import { ACTIVE_GROUP_STORAGE_KEY } from '../../lib/group/activeGroup'
import { createWrapper, makeAuthState } from '../../test/contexts'
import { fakeSupabase } from '../../test/fakeSupabase'

vi.mock('../../lib/supabase', async () => (await import('../../test/fakeSupabase')).supabaseModuleMock)

// Slik Supabase svarer på group_members.select('role, groups(…)')
const memberships = [
  { role: 'owner', groups: { id: 'kasse-1', name: '7B', invite_code: 'ABCD2345' } },
  { role: 'viewer', groups: { id: 'kasse-2', name: 'Fotball', invite_code: 'EFGH6789' } },
]

function renderActiveGroup(userId: string | null) {
  const { wrapper } = createWrapper({ auth: makeAuthState(userId), groupProvider: GroupProvider })
  return renderHook(() => useActiveGroup(), { wrapper })
}

beforeEach(() => {
  fakeSupabase.reset()
  window.localStorage.clear()
})

describe('GroupProvider', () => {
  it('logget ut: ingen kasser og ingen spørring', () => {
    const { result } = renderActiveGroup(null)

    expect(result.current.status).toBe('ready')
    expect(result.current.activeGroup).toBeNull()
    expect(result.current.canWrite).toBe(false)
    expect(fakeSupabase.calls).toHaveLength(0)
  })

  it('henter bare egne medlemskap og velger den første kassen', async () => {
    fakeSupabase.respondWith({ data: memberships, error: null })
    const { result } = renderActiveGroup('bruker-1')

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(fakeSupabase.argsOf('from')).toEqual([['group_members']])
    expect(fakeSupabase.argsOf('eq')).toEqual([['user_id', 'bruker-1']])
    expect(result.current.groups.map((g) => g.name)).toEqual(['7B', 'Fotball'])
    expect(result.current.activeGroup?.id).toBe('kasse-1')
    expect(result.current.role).toBe('owner')
    expect(result.current.canWrite).toBe(true)
    expect(result.current.isOwner).toBe(true)
  })

  it('husker valgt kasse, og en leser kan ikke skrive', async () => {
    fakeSupabase.respondWith({ data: memberships, error: null })
    window.localStorage.setItem(ACTIVE_GROUP_STORAGE_KEY, 'kasse-2')
    const { result } = renderActiveGroup('bruker-1')

    await waitFor(() => expect(result.current.activeGroup?.id).toBe('kasse-2'))
    expect(result.current.role).toBe('viewer')
    expect(result.current.canWrite).toBe(false)
  })

  it('bruker ikke en lagret kasse brukeren ikke er med i', async () => {
    fakeSupabase.respondWith({ data: memberships, error: null })
    window.localStorage.setItem(ACTIVE_GROUP_STORAGE_KEY, 'en-annens-kasse')
    const { result } = renderActiveGroup('bruker-1')

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.activeGroup?.id).toBe('kasse-1')
  })

  it('setActiveGroupId bytter kasse og lagrer valget', async () => {
    fakeSupabase.respondWith({ data: memberships, error: null })
    const { result } = renderActiveGroup('bruker-1')
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.setActiveGroupId('kasse-2'))
    expect(result.current.activeGroup?.name).toBe('Fotball')
    expect(window.localStorage.getItem(ACTIVE_GROUP_STORAGE_KEY)).toBe('kasse-2')
  })

  it('viser feil når kassene ikke kan hentes', async () => {
    fakeSupabase.respondWith({ data: null, error: { message: 'nettverksfeil' } })
    const { result } = renderActiveGroup('bruker-1')

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.message).toBe('nettverksfeil')
    expect(result.current.canWrite).toBe(false)
  })
})
