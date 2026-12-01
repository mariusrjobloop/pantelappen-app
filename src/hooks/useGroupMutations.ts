import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getSupabase } from '../lib/supabase'
import { groupFormText as t } from '../lib/content/onboarding'
import { membershipsQueryKey } from '../lib/group/memberships'
import { useActiveGroup } from './useActiveGroup'

/** Feilkodene fra create_group / join_group (se supabase/migrations/2026-11-30_1_kasser.sql). */
export function groupErrorMessage(error: { code?: string }): string {
  if (error.code === '42501') return t.notSignedIn // auth.uid() var null: innloggingen har gått ut
  if (error.code === 'P0002') return t.unknownCode
  if (error.code === '23514') return t.invalidName // CHECK på groups.name
  return t.generic
}

/**
 * Etter at brukeren har fått en ny kasse: vis den, og vent til kasselisten er hentet på nytt.
 * Uten ventingen ville rutevakten se den gamle listen (kanskje tom) og sende til /kom-i-gang.
 */
function useActivateGroup() {
  const queryClient = useQueryClient()
  const { setActiveGroupId } = useActiveGroup()

  return async (groupId: string) => {
    setActiveGroupId(groupId)
    await queryClient.invalidateQueries({ queryKey: membershipsQueryKey })
  }
}

/** Oppretter en kasse med brukeren som eier (create_group). Navnet må være sjekket med validateGroupName. */
export function useCreateGroup() {
  const activate = useActivateGroup()

  return useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await getSupabase().rpc('create_group', { p_name: name })
      if (error) throw new Error(groupErrorMessage(error))
      return data
    },
    onSuccess: activate,
  })
}

/**
 * Blir med i en kasse som leser (join_group). Koden må være sjekket med normalizeInviteCode.
 * Er brukeren allerede med, beholder hen rollen sin, og kassen vises.
 */
export function useJoinGroup() {
  const activate = useActivateGroup()

  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await getSupabase().rpc('join_group', { p_code: code })
      if (error) throw new Error(groupErrorMessage(error))
      return data
    },
    onSuccess: activate,
  })
}
