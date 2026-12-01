// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createWrapper, makeGroupState } from '../test/contexts'
import { fakeSupabase } from '../test/fakeSupabase'
import { groupFormText } from '../lib/content/onboarding'
import { membershipsQueryKey } from '../lib/group/memberships'
import { groupErrorMessage, useCreateGroup, useJoinGroup } from './useGroupMutations'

vi.mock('../lib/supabase', async () => (await import('../test/fakeSupabase')).supabaseModuleMock)

beforeEach(() => fakeSupabase.reset())

describe('useCreateGroup og useJoinGroup', () => {
  it('henter kasselisten på nytt og viser den nye kassen', async () => {
    fakeSupabase.respondWith({ data: 'kasse-ny', error: null })
    const setActiveGroupId = vi.fn()
    const { wrapper, queryClient } = createWrapper({ group: makeGroupState({ setActiveGroupId }) })
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useCreateGroup(), { wrapper })
    await result.current.mutateAsync('7B')

    expect(setActiveGroupId).toHaveBeenCalledWith('kasse-ny')
    expect(invalidate).toHaveBeenCalledWith({ queryKey: membershipsQueryKey })
  })

  it('sender koden som en parameter til join_group, aldri som en del av en spørring', async () => {
    fakeSupabase.respondWith({ data: 'kasse-9', error: null })
    const { wrapper } = createWrapper()

    const { result } = renderHook(() => useJoinGroup(), { wrapper })
    await result.current.mutateAsync('QRST6789')

    expect(fakeSupabase.calls).toEqual([{ method: 'rpc', args: ['join_group', { p_code: 'QRST6789' }] }])
  })

  it('viser ikke databasens feiltekst, bare en fast melding', async () => {
    fakeSupabase.respondWith({ data: null, error: { code: '23514', message: 'new row violates check constraint …' } })
    const { wrapper } = createWrapper()

    const { result } = renderHook(() => useCreateGroup(), { wrapper })
    await expect(result.current.mutateAsync('x')).rejects.toThrow(groupFormText.invalidName)
  })
})

describe('groupErrorMessage', () => {
  it('oversetter feilkodene fra create_group og join_group', () => {
    expect(groupErrorMessage({ code: '42501' })).toBe(groupFormText.notSignedIn)
    expect(groupErrorMessage({ code: 'P0002' })).toBe(groupFormText.unknownCode)
    expect(groupErrorMessage({ code: '23514' })).toBe(groupFormText.invalidName)
    expect(groupErrorMessage({})).toBe(groupFormText.generic)
  })
})
