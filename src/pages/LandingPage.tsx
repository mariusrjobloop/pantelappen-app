import { Navigate } from 'react-router'
import { LoadingMessage } from '../components/ui/LoadingMessage'
import { HeroSection } from '../components/sections/landing/HeroSection'
import { HowItWorksSection } from '../components/sections/landing/HowItWorksSection'
import { ForClassSection } from '../components/sections/landing/ForClassSection'
import { AlsoForSection } from '../components/sections/landing/AlsoForSection'
import { FinalCtaSection } from '../components/sections/landing/FinalCtaSection'
import { useAuth } from '../hooks/useAuth'
import { authText } from '../lib/content/auth'

/** Forsiden. Innloggede sendes rett til oversikten (og videre til /kom-i-gang uten kasse). */
export function LandingPage() {
  const { status } = useAuth()

  if (status === 'loading') return <LoadingMessage>{authText.checking}</LoadingMessage>
  if (status === 'signedIn') return <Navigate to="/oversikt" replace />

  return (
    <>
      <HeroSection />
      <HowItWorksSection />
      <ForClassSection />
      <AlsoForSection />
      <FinalCtaSection />
    </>
  )
}
