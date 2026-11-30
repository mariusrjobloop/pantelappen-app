import type { GroupRole } from '../../types/models'

/** Eier og redigerer kan registrere og endre. Samme regel som private.can_write_group i databasen. */
export function canWriteRole(role: GroupRole | null): boolean {
  return role === 'owner' || role === 'editor'
}

/** Bare eieren styrer medlemmer, kode og navn. Samme regel som private.is_group_owner. */
export function isOwnerRole(role: GroupRole | null): boolean {
  return role === 'owner'
}
