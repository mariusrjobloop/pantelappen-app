import { LandingCtas } from './LandingCtas'
import { ExampleBalanceCard } from './ExampleBalanceCard'
import { landingContent } from '../../../lib/content/landing'

const text = landingContent.hero

/** Toppen av forsiden: sidens eneste h1, knappene og eksempelkortet. */
export function HeroSection() {
  return (
    <div className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr] md:gap-12">
      <div>
        <p className="font-semibold text-ink-muted">{text.eyebrow}</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-6xl">{text.title}</h1>
        <p className="mt-4 max-w-prose text-lg text-ink-muted">{text.intro}</p>
        <div className="mt-8">
          <LandingCtas />
        </div>
        <p className="mt-4 text-ink-muted">{text.loginNote}</p>
      </div>
      <ExampleBalanceCard />
    </div>
  )
}
