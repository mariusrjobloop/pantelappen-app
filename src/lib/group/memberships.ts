import { getSupabase } from '../supabase'
import type { MemberGroup } from '../../types/models'

export const membershipsQueryKey = ['memberships'] as const

/**
 * Kassene brukeren er med i, med rollen sin.
 * RLS gir bare egne medlemskap. Filteret på user_id er et ekstra lag og gjør
 * spørringen billig.
 */
export async function fetchMemberGroups(userId: string): Promise<MemberGroup[]> {
  const { data, error } = await getSupabase()
    .from('group_members')
    .select('role, groups(id, name, invite_code)')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)

  // groups kan i teorien mangle hvis RLS skjuler kassen. Da hoppes raden over.
  return data.flatMap((row) =>
    row.groups
      ? [{ id: row.groups.id, name: row.groups.name, invite_code: row.groups.invite_code, role: row.role }]
      : [],
  )
}
