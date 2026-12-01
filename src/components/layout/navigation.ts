import { CirclePlus, History, House, ShoppingBag, UserRound, type LucideIcon } from 'lucide-react'
import { navItems } from '../../lib/content/common'

export type ResolvedNavItem = {
  to: string
  label: string
  icon: LucideIcon
  /** Fremhevet handling (Registrer), vises som en stor rund knapp i mobilmenyen. */
  primary?: boolean
}

const icons: Record<string, LucideIcon> = {
  '/oversikt': House,
  '/historikk': History,
  '/utgifter': ShoppingBag,
  '/registrer': CirclePlus,
  '/konto': UserRound,
}

/** Menypunktene brukeren skal se, i samme rekkefølge for topp- og bunnmeny. */
export function resolveNavItems(canWrite: boolean): ResolvedNavItem[] {
  return navItems
    .filter((item) => item.visibleFor === 'all' || canWrite)
    .map((item) => ({ to: item.to, label: item.label, icon: icons[item.to], primary: item.to === '/registrer' }))
}
