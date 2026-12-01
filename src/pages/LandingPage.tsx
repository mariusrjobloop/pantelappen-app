import { Navigate } from 'react-router'
import { ArrowRight, LogIn } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { ButtonLink } from '../components/ui/ButtonLink'
import { LoadingMessage } from '../components/ui/LoadingMessage'
import { useAuth } from '../hooks/useAuth'
import { authText } from '../lib/content/auth'
import { landingContent } from '../lib/content/landing'

/**
 * Forsiden. Innloggede sendes rett til oversikten (og videre til /kom-i-gang uten kasse).
 * Midlertidig enkel; hele forsiden lages i steg 5.
 */
export function LandingPage() {
  const { status } = useAuth()

  if (status === 'loading') return <LoadingMessage>{authText.checking}</LoadingMessage>
  if (status === 'signedIn') return <Navigate to="/oversikt" replace />

  return (
    <>
      <PageHeader title={landingContent.title} intro={landingContent.intro} />
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/kom-i-gang" size="lg" trailingIcon={ArrowRight}>
          {landingContent.start}
        </ButtonLink>
        <ButtonLink to="/logg-inn" size="lg" variant="secondary" icon={LogIn}>
          {landingContent.login}
        </ButtonLink>
      </div>
    </>
  )
}
