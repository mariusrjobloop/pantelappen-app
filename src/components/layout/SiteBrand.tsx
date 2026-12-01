import { NavLink } from 'react-router'
import { Recycle } from 'lucide-react'
import { IconBadge } from '../ui/IconBadge'
import { appContent } from '../../lib/content/common'

type SiteBrandProps = {
  /** Hvor logoen lenker: forsiden når man er utlogget, oversikten inne i appen. */
  to: string
  /** Linjen under ordmerket, f.eks. navnet på kassen. Vises som tekst (React escaper den). */
  subtitle: string
}

/** Logoen øverst til venstre, felles for appen og de offentlige sidene. */
export function SiteBrand({ to, subtitle }: SiteBrandProps) {
  return (
    <NavLink to={to} className="inline-flex min-h-tap w-fit min-w-0 items-center gap-3 rounded-2xl">
      <IconBadge icon={Recycle} tone="green" size="md" className="-rotate-6" />
      <span className="flex min-w-0 flex-col leading-none">
        <span className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{appContent.wordmark}</span>
        <span className="mt-1 truncate text-sm text-ink-muted">{subtitle}</span>
      </span>
    </NavLink>
  )
}
