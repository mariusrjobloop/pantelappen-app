import { useQuery } from '@tanstack/react-query'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { useActiveGroup } from './useActiveGroup'
import type { PantEntry } from '../types/models'

/** Starten på nøkkelen. Hele nøkkelen er [...pantEntriesQueryKey, kasse-id]. */
export const pantEntriesQueryKey = ['pant_entries'] as const

/** Aktive pantelapper i kassen som vises, nyeste først. Kjører ikke før en kasse er valgt. */
export function usePantEntries() {
  const { activeGroup } = useActiveGroup()
  const groupId = activeGroup?.id ?? null

  return useQuery({
    queryKey: [...pantEntriesQueryKey, groupId],
    enabled: isSupabaseConfigured && groupId !== null,
    queryFn: async (): Promise<PantEntry[]> => {
      if (groupId === null) return []
      const { data, error } = await getSupabase()
        .from('pant_entries')
        .select('*')
        .eq('group_id', groupId)
        // Den som kan skrive, får også slettede rader fra databasen (for gjenoppretting), så filtrer alltid her.
        .is('deleted_at', null)
        .order('pant_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)
      return data
    },
  })
}
