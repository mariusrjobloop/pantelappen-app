import { AlarmClock, Eye, Lock, PenLine, type LucideIcon } from 'lucide-react'
import { LandingSection } from './LandingSection'
import { IconBadge, type IconBadgeTone } from '../../ui/IconBadge'
import { landingContent, type LandingFeatureId } from '../../../lib/content/landing'

const text = landingContent.forClass

const featureStyle: Record<LandingFeatureId, { icon: LucideIcon; tile: string; iconTone: IconBadgeTone }> = {
  shared: { icon: Eye, tile: 'bg-tile-yellow', iconTone: 'surface' },
  roles: { icon: PenLine, tile: 'bg-tile-pink', iconTone: 'surface' },
  private: { icon: Lock, tile: 'border-2 border-border/40 bg-surface', iconTone: 'green' },
  reminder: { icon: AlarmClock, tile: 'bg-tile-yellow', iconTone: 'surface' },
}

/** «Laget for klassen»: fire fliser om åpenhet, roller, personvern og påminnelser. */
export function ForClassSection() {
  return (
    <LandingSection heading={text.heading} intro={text.intro}>
      <ul className="grid gap-6 sm:grid-cols-2">
        {text.features.map((feature) => {
          const style = featureStyle[feature.id]
          return (
            <li key={feature.id} className={`flex gap-4 rounded-tile p-5 text-ink sm:p-7 ${style.tile}`}>
              <IconBadge icon={style.icon} tone={style.iconTone} />
              <div>
                <h3 className="text-xl font-bold">{feature.title}</h3>
                <p className="mt-1 text-ink-muted">{feature.body}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </LandingSection>
  )
}
