import { Outlet } from 'react-router'
import { SkipLink } from '../ui/SkipLink'
import { BottomNav } from './BottomNav'
import { SiteBrand } from './SiteBrand'
import { SiteFooter } from './SiteFooter'
import { TopNav } from './TopNav'
import { resolveNavItems } from './navigation'
import { useActiveGroup } from '../../hooks/useActiveGroup'
import { appContent } from '../../lib/content/common'

const MAIN_ID = 'hovedinnhold'

/** Rammen rundt appsidene (oversikt, historikk …), med meny. Rutevaktene ligger inni (se router.tsx). */
export function AppLayout() {
  const { canWrite, activeGroup } = useActiveGroup()
  const items = resolveNavItems(canWrite)

  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink targetId={MAIN_ID} label={appContent.skipLink} />

      <header>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 pt-5 pb-2 sm:pt-6">
          <SiteBrand to="/oversikt" subtitle={activeGroup?.name ?? appContent.tagline} />
          <TopNav items={items} />
        </div>
      </header>

      <main
        id={MAIN_ID}
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 focus:outline-none sm:pt-8"
      >
        <Outlet />
      </main>

      <SiteFooter aboveBottomNav />
      <BottomNav items={items} />
    </div>
  )
}
