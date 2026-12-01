import { Recycle } from 'lucide-react'
import { appContent } from '../../lib/content/common'

/** Bunnteksten. `aboveBottomNav` gir ekstra marg på mobil, så teksten ikke havner bak bunnmenyen. */
export function SiteFooter({ aboveBottomNav = false }: { aboveBottomNav?: boolean }) {
  return (
    <footer className={aboveBottomNav ? 'pb-28 sm:pb-0' : undefined}>
      <p className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-8 text-ink-muted">
        <Recycle aria-hidden="true" className="size-5 shrink-0" />
        {appContent.footer}
      </p>
    </footer>
  )
}
