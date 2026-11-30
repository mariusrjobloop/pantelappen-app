// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createWrapper, makeGroupState } from '../test/contexts'
import { fakeSupabase } from '../test/fakeSupabase'
import { registerText } from '../lib/content/forms'
import { useCreateExpense, useCreatePant } from './useCreateEntry'
import { useExpenses } from './useExpenses'
import { usePantEntries } from './usePantEntries'
import type { PantEntryDraft } from '../types/models'

vi.mock('../lib/supabase', async () => (await import('../test/fakeSupabase')).supabaseModuleMock)

beforeEach(() => fakeSupabase.reset())

describe('lesing er begrenset til kassen som vises', () => {
  it('usePantEntries henter bare pantelapper med kassens group_id', async () => {
    const { wrapper, queryClient } = createWrapper()
    const { result } = renderHook(() => usePantEntries(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(fakeSupabase.argsOf('from')).toEqual([['pant_entries']])
    expect(fakeSupabase.argsOf('eq')).toContainEqual(['group_id', 'kasse-1'])
    // Kassens id er en del av nøkkelen, så bytte av kasse gir egne data i cachen
    expect(queryClient.getQueryData(['pant_entries', 'kasse-1'])).toEqual([])
  })

  it('useExpenses henter bare utgifter med kassens group_id', async () => {
    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useExpenses(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(fakeSupabase.argsOf('from')).toEqual([['expenses']])
    expect(fakeSupabase.argsOf('eq')).toContainEqual(['group_id', 'kasse-1'])
  })

  it('henter ingenting når ingen kasse er valgt', () => {
    const { wrapper } = createWrapper({ group: makeGroupState({ activeGroup: null }) })
    const pant = renderHook(() => usePantEntries(), { wrapper })
    const expenses = renderHook(() => useExpenses(), { wrapper })

    expect(pant.result.current.fetchStatus).toBe('idle')
    expect(expenses.result.current.fetchStatus).toBe('idle')
    expect(fakeSupabase.calls).toHaveLength(0)
  })
})

describe('lagring havner i kassen som vises', () => {
  const draft: PantEntryDraft = { amount_ore: 15000, pant_date: '2026-11-30', note: null }

  it('useCreatePant legger til kassens group_id', async () => {
    fakeSupabase.respondWith({ data: { id: 'ny' }, error: null })
    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useCreatePant(), { wrapper })

    await result.current.mutateAsync(draft)
    expect(fakeSupabase.argsOf('insert')).toEqual([[{ ...draft, group_id: 'kasse-1' }]])
  })

  it('useCreatePant lar ikke skjemadata flytte raden til en annen kasse', async () => {
    fakeSupabase.respondWith({ data: { id: 'ny' }, error: null })
    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useCreatePant(), { wrapper })

    const sneaky = { ...draft, group_id: 'en-annen-kasse' } as PantEntryDraft
    await result.current.mutateAsync(sneaky)
    expect(fakeSupabase.argsOf('insert')[0]).toEqual([expect.objectContaining({ group_id: 'kasse-1' })])
  })

  it('useCreateExpense legger til kassens group_id', async () => {
    fakeSupabase.respondWith({ data: { id: 'ny' }, error: null })
    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useCreateExpense(), { wrapper })

    const expense = { amount_ore: 2000, spent_date: '2026-11-30', description: 'Saft' }
    await result.current.mutateAsync(expense)
    expect(fakeSupabase.argsOf('insert')).toEqual([[{ ...expense, group_id: 'kasse-1' }]])
  })

  it('lagrer ingenting uten kasse', async () => {
    const { wrapper } = createWrapper({ group: makeGroupState({ activeGroup: null }) })
    const { result } = renderHook(() => useCreatePant(), { wrapper })

    await expect(result.current.mutateAsync(draft)).rejects.toThrow(registerText.noPermission)
    expect(fakeSupabase.calls).toHaveLength(0)
  })

  it('viser «ingen skrivetilgang» når databasen sier nei (42501)', async () => {
    fakeSupabase.respondWith({ data: null, error: { code: '42501', message: 'new row violates row-level security' } })
    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useCreatePant(), { wrapper })

    await expect(result.current.mutateAsync(draft)).rejects.toThrow(registerText.noPermission)
  })
})
