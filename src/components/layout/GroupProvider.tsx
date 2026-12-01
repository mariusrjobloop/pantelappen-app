import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../hooks/useAuth'
import { ACTIVE_GROUP_STORAGE_KEY, pickActiveGroup } from '../../lib/group/activeGroup'
import { GroupContext, type GroupState } from '../../lib/group/GroupContext'
import { fetchMemberGroups, membershipsQueryKey } from '../../lib/group/memberships'
import { canWriteRole, isOwnerRole } from '../../lib/group/roles'
import type { MemberGroup } from '../../types/models'

const NO_GROUPS: MemberGroup[] = []

// localStorage kan være utilgjengelig (f.eks. strenge personverninnstillinger). Da huskes ikke valget.
function readStoredGroupId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_GROUP_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredGroupId(id: string) {
  try {
    window.localStorage.setItem(ACTIVE_GROUP_STORAGE_KEY, id)
  } catch {
    // Ignorer: valget gjelder bare til siden lastes på nytt.
  }
}

/** Holder styr på hvilke kasser brukeren er med i, og hvilken som vises. Må ligge inne i <AuthProvider>. */
export function GroupProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, user } = useAuth()
  const userId = user?.id ?? null
  const [storedId, setStoredId] = useState<string | null>(readStoredGroupId)

  const query = useQuery({
    queryKey: [...membershipsQueryKey, userId],
    enabled: userId !== null,
    queryFn: () => fetchMemberGroups(userId!),
  })

  const groups = userId ? (query.data ?? NO_GROUPS) : NO_GROUPS
  const activeGroup = pickActiveGroup(groups, storedId)
  const role = activeGroup?.role ?? null

  let status: GroupState['status'] = 'ready'
  if (authStatus === 'loading' || (userId !== null && query.isPending && !query.isError)) status = 'loading'
  else if (userId !== null && query.isError) status = 'error'

  const setActiveGroupId = useCallback((id: string) => {
    setStoredId(id)
    writeStoredGroupId(id)
  }, [])

  const { refetch: refetchQuery } = query
  const refetch = useCallback(() => void refetchQuery(), [refetchQuery])

  const value = useMemo<GroupState>(
    () => ({
      status,
      error: query.error,
      groups,
      activeGroup,
      role,
      canWrite: canWriteRole(role),
      isOwner: isOwnerRole(role),
      setActiveGroupId,
      refetch,
    }),
    [status, query.error, groups, activeGroup, role, setActiveGroupId, refetch],
  )

  return <GroupContext value={value}>{children}</GroupContext>
}
