import type { MemberGroup } from '../../types/models'

/** Nøkkel i localStorage for kassen brukeren sist valgte. */
export const ACTIVE_GROUP_STORAGE_KEY = 'pantebanken.activeGroupId'

/**
 * Velger hvilken kasse som skal vises.
 * Den lagrede id-en brukes bare hvis brukeren faktisk er med i den kassen. Ellers den
 * første i listen, eller null når brukeren ikke er med i noen.
 * (localStorage kan endres av hvem som helst, så verdien er aldri til å stole på alene.
 * Databasen sjekker uansett tilgangen.)
 */
export function pickActiveGroup(groups: readonly MemberGroup[], storedId: string | null): MemberGroup | null {
  if (groups.length === 0) return null
  return groups.find((group) => group.id === storedId) ?? groups[0]
}
