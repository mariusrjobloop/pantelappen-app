import { createContext } from 'react'
import type { GroupRole, MemberGroup } from '../../types/models'

export type GroupState = {
  /**
   * 'loading' mens innlogging eller kasser hentes. 'ready' også når brukeren er logget ut
   * eller ikke er med i noen kasse (da er groups tom og activeGroup null).
   */
  status: 'loading' | 'ready' | 'error'
  /** Teknisk feilmelding hvis kassene ikke kunne hentes. */
  error: Error | null
  /** Kassene brukeren er med i, eldste medlemskap først. */
  groups: MemberGroup[]
  /** Kassen som vises nå. */
  activeGroup: MemberGroup | null
  role: GroupRole | null
  /** Eier eller redigerer: kan registrere og endre. */
  canWrite: boolean
  isOwner: boolean
  /** Bytter kasse og husker valget i nettleseren. */
  setActiveGroupId: (id: string) => void
  /** Henter kassene på nytt, f.eks. etter at eieren har gitt deg en ny rolle. */
  refetch: () => void
}

export const GroupContext = createContext<GroupState | null>(null)
