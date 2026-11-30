import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getSupabase } from '../lib/supabase'
import { registerText } from '../lib/content/forms'
import { useActiveGroup } from './useActiveGroup'
import { expensesQueryKey } from './useExpenses'
import { pantEntriesQueryKey } from './usePantEntries'
import type { ExpenseDraft, PantEntryDraft } from '../types/models'

/** Gjør en databasefeil om til en melding et menneske forstår. */
export function toUserMessage(error: { code?: string }): string {
  // 42501 = insufficient_privilege: RLS sa nei (brukeren kan ikke skrive i kassen)
  if (error.code === '42501') return registerText.noPermission
  return registerText.genericError
}

/** Lagrer en pantelapp i kassen som vises. Skjemaet trenger ikke vite hvilken kasse det er. */
export function useCreatePant() {
  const queryClient = useQueryClient()
  const groupId = useActiveGroup().activeGroup?.id ?? null

  return useMutation({
    mutationFn: async (entry: PantEntryDraft) => {
      if (groupId === null) throw new Error(registerText.noPermission)
      // group_id settes sist, så ingenting i skjemadataene kan peke raden til en annen kasse
      const { data, error } = await getSupabase()
        .from('pant_entries')
        .insert({ ...entry, group_id: groupId })
        .select()
        .single()
      if (error) throw new Error(toUserMessage(error))
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pantEntriesQueryKey }),
  })
}

/** Lagrer en utgift i kassen som vises. */
export function useCreateExpense() {
  const queryClient = useQueryClient()
  const groupId = useActiveGroup().activeGroup?.id ?? null

  return useMutation({
    mutationFn: async (expense: ExpenseDraft) => {
      if (groupId === null) throw new Error(registerText.noPermission)
      const { data, error } = await getSupabase()
        .from('expenses')
        .insert({ ...expense, group_id: groupId })
        .select()
        .single()
      if (error) throw new Error(toUserMessage(error))
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: expensesQueryKey }),
  })
}
