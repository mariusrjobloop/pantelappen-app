import { Building2, Heart, House, Music, Tent, Trophy, type LucideIcon } from 'lucide-react'
import { LandingSection } from './LandingSection'
import { landingContent, type LandingGroupId } from '../../../lib/content/landing'

const text = landingContent.alsoFor

const groupIcon: Record<LandingGroupId, LucideIcon> = {
  sports: Trophy,
  band: Music,
  scouts: Tent,
  friends: Heart,
  family: House,
  housing: Building2,
}

/** «Passer også for»: andre grupper som samler pant. */
export function AlsoForSection() {
  return (
    <LandingSection heading={text.heading} intro={text.intro}>
      <ul className="flex flex-wrap gap-3">
        {text.groups.map((group) => {
          const Icon = groupIcon[group.id]
          return (
            <li
              key={group.id}
              className="inline-flex min-h-tap items-center gap-2 rounded-full border-2 border-border/40 bg-surface px-4 py-2 font-semibold"
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
              {group.label}
            </li>
          )
        })}
      </ul>
    </LandingSection>
  )
}
