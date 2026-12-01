import { useId, type ReactNode } from 'react'

type LandingSectionProps = {
  heading: string
  intro?: string
  children: ReactNode
}

/** En seksjon på forsiden med h2, koblet til skjermlesere via aria-labelledby. */
export function LandingSection({ heading, intro, children }: LandingSectionProps) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="mt-16 sm:mt-24">
      <h2 id={headingId} className="text-3xl font-extrabold tracking-tight sm:text-4xl">
        {heading}
      </h2>
      {intro && <p className="mt-3 max-w-prose text-ink-muted">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  )
}
