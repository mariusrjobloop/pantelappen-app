import { Outlet, useMatch } from 'react-router'
import { LogIn } from 'lucide-react'
import { SkipLink } from '../ui/SkipLink'
import { ButtonLink } from '../ui/ButtonLink'
import { SiteBrand } from './SiteBrand'
import { SiteFooter } from './SiteFooter'
import { useAuth } from '../../hooks/useAuth'
import { appContent } from '../../lib/content/common'
import { authText } from '../../lib/content/auth'

const MAIN_ID = 'hovedinnhold'

/** Rammen rundt forsiden, innlogging, invitasjon og /kom-i-gang. Ingen appmeny. */
export function PublicLayout() {
  const { status } = useAuth()
  const onLoginPage = useMatch('/logg-inn') !== null

  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink targetId={MAIN_ID} label={appContent.skipLink} />

      <header>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 pt-5 pb-2 sm:pt-6">
          <SiteBrand to="/" subtitle={appContent.tagline} />
          {/* Skjult under sm: på 360 px får ikke logo og knapp plass på én linje, og alle
              offentlige sider har sin egen innloggingsknapp lenger ned. */}
          {status === 'signedOut' && !onLoginPage && (
            <ButtonLink to="/logg-inn" variant="secondary" icon={LogIn} className="shrink-0 max-sm:hidden">
              {authText.signIn}
            </ButtonLink>
          )}
        </div>
      </header>

      <main
        id={MAIN_ID}
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 focus:outline-none sm:pt-8"
      >
        <Outlet />
      </main>

      <SiteFooter />
    </div>
  )
}
