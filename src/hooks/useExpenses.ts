import { useQuery } from '@tanstack/react-query'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { useActiveGroup } from './useActiveGroup'
import type { Expense } from '../types/models'

/** Starten på nøkkelen. Hele nøkkelen er [...expensesQueryKey, kasse-id]. */
export const expensesQueryKey = ['expenses'] as const

/** Aktive utgifter i kassen som vises, nyeste først. Kjører ikke før en kasse er valgt. */
export function useExpenses() {
  const { activeGroup } = useActiveGroup()
  const groupId = activeGroup?.id ?? null

  return useQuery({
    queryKey: [...expensesQueryKey, groupId],
    enabled: isSupabaseConfigured && groupId !== null,
    queryFn: async (): Promise<Expense[]> => {
      if (groupId === null) return []
      const { data, error } = await getSupabase()
        .from('expenses')
        .select('*')
        .eq('group_id', groupId)
        .is('deleted_at', null)
        .order('spent_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)
      return data
    },
  })
}
