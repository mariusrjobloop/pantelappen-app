import { ArrowRight, LogIn } from 'lucide-react'
import { ButtonLink } from '../../ui/ButtonLink'
import { landingContent } from '../../../lib/content/landing'

/** «Kom i gang» og «Logg inn», brukt øverst og nederst på forsiden. */
export function LandingCtas() {
  return (
    <div className="flex flex-wrap gap-3">
      <ButtonLink to="/kom-i-gang" size="lg" trailingIcon={ArrowRight}>
        {landingContent.start}
      </ButtonLink>
      <ButtonLink to="/logg-inn" size="lg" variant="secondary" icon={LogIn}>
        {landingContent.login}
      </ButtonLink>
    </div>
  )
}
