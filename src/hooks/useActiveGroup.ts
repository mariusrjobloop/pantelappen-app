import { use } from 'react'
import { GroupContext, type GroupState } from '../lib/group/GroupContext'

export function useActiveGroup(): GroupState {
  const group = use(GroupContext)
  if (!group) throw new Error('useActiveGroup må brukes inne i <GroupProvider>.')
  return group
}
