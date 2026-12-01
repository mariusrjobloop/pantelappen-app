import { CirclePlus, ReceiptText, Share2, type LucideIcon } from 'lucide-react'
import { LandingSection } from './LandingSection'
import { IconBadge, type IconBadgeTone } from '../../ui/IconBadge'
import { landingContent, type LandingStepId } from '../../../lib/content/landing'

const text = landingContent.howItWorks

const stepStyle: Record<LandingStepId, { icon: LucideIcon; tone: IconBadgeTone }> = {
  create: { icon: CirclePlus, tone: 'green' },
  invite: { icon: Share2, tone: 'yellow' },
  register: { icon: ReceiptText, tone: 'pink' },
}

/** «Slik fungerer det»: tre nummererte steg. <ol> gir nummereringen til skjermlesere. */
export function HowItWorksSection() {
  return (
    <LandingSection heading={text.heading}>
      <ol className="grid gap-6 md:grid-cols-3">
        {text.steps.map((step, index) => {
          const style = stepStyle[step.id]
          return (
            <li key={step.id} className="rounded-tile border-2 border-border/40 bg-surface p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <IconBadge icon={style.icon} tone={style.tone} />
                <span aria-hidden="true" className="font-display text-5xl font-extrabold text-ink-muted">
                  {index + 1}
                </span>
              </div>
              <h3 className="mt-4 text-xl font-bold">{step.title}</h3>
              <p className="mt-2 text-ink-muted">{step.body}</p>
            </li>
          )
        })}
      </ol>
    </LandingSection>
  )
}
