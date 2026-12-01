import { useId } from 'react'
import { ArrowDownLeft, ArrowUpRight, Recycle, ShoppingBag, Wallet } from 'lucide-react'
import { IconBadge } from '../../ui/IconBadge'
import { landingContent } from '../../../lib/content/landing'
import { formatKroner } from '../../../lib/format'

const text = landingContent.example

/**
 * Et fast, oppdiktet saldokort som viser hvordan oversikten ser ut.
 * Ingen overskrifter og ingen lenker, så det ikke forveksles med ekte data eller blir et tabstopp.
 */
export function ExampleBalanceCard() {
  const captionId = useId()

  return (
    <figure
      aria-labelledby={captionId}
      className="relative rotate-1 rounded-tile bg-brand p-5 text-on-brand shadow-xl shadow-on-brand/10 sm:p-7"
    >
      <figcaption id={captionId} className="sr-only">
        {text.caption}
      </figcaption>

      <span
        aria-hidden="true"
        className="absolute -top-3 right-5 -rotate-3 rounded-full bg-chip-pink px-3 py-1 text-sm font-bold text-on-chip"
      >
        {text.badge}
      </span>

      <div className="flex items-center gap-3">
        <IconBadge icon={Wallet} tone="surface" />
        <div>
          <p className="text-sm font-semibold tracking-wide uppercase opacity-80">{text.groupName}</p>
          <p className="font-display text-2xl font-bold">{text.heading}</p>
        </div>
      </div>

      <p className="mt-4 font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
        {formatKroner(text.balanceOre)}
      </p>

      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
        <div className="flex items-center gap-2">
          <dt className="flex items-center gap-2 text-on-brand-muted">
            <ArrowDownLeft aria-hidden="true" className="size-5 text-on-brand" strokeWidth={2.5} />
            {text.pantIn}
          </dt>
          <dd className="font-bold">{formatKroner(text.pantInOre)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="flex items-center gap-2 text-on-brand-muted">
            <ArrowUpRight aria-hidden="true" className="size-5 text-on-brand" strokeWidth={2.5} />
            {text.spent}
          </dt>
          <dd className="font-bold">{formatKroner(text.spentOre)}</dd>
        </div>
      </dl>

      <div className="mt-5 rounded-2xl bg-surface p-4 text-ink">
        <p className="text-sm font-semibold text-ink-muted">{text.recentLabel}</p>
        <ul className="mt-2">
          {text.recent.map((item) => {
            const isPant = item.kind === 'pant'
            return (
              <li key={item.id} className="flex items-center gap-3 border-b-2 border-surface-muted py-2 last:border-b-0">
                <IconBadge icon={isPant ? Recycle : ShoppingBag} tone={isPant ? 'green' : 'pink'} size="sm" />
                <span className="min-w-0 flex-1 font-semibold">{item.text}</span>
                <span
                  className={`font-bold whitespace-nowrap tabular-nums ${isPant ? 'text-positive' : 'text-ink'}`}
                >
                  {isPant ? '+ ' : '− '}
                  {formatKroner(item.amountOre)}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </figure>
  )
}
