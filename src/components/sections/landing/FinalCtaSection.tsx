import { useId } from 'react'
import { ArrowRight, LogIn, Recycle } from 'lucide-react'
import { IconBadge } from '../../ui/IconBadge'
import { ButtonLink } from '../../ui/ButtonLink'
import { landingContent } from '../../../lib/content/landing'

const text = landingContent.finalCta

/**
 * Siste oppfordring på en grønn flis. Knappene bruker egne varianter for merkeflaten,
 * fordi den vanlige primærknappen i mørkt tema er grønn og ville forsvunnet mot flisen.
 */
export function FinalCtaSection() {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="brand-scope mt-16 rounded-tile bg-brand p-6 text-on-brand sm:mt-24 sm:p-10"
    >
      <IconBadge icon={Recycle} tone="surface" size="lg" className="-rotate-6" />
      <h2 id={headingId} className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
        {text.heading}
      </h2>
      <p className="mt-2 text-lg">{text.body}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink to="/kom-i-gang" size="lg" variant="onBrand" trailingIcon={ArrowRight}>
          {landingContent.start}
        </ButtonLink>
        <ButtonLink to="/logg-inn" size="lg" variant="onBrandOutline" icon={LogIn}>
          {landingContent.login}
        </ButtonLink>
      </div>
    </section>
  )
}
