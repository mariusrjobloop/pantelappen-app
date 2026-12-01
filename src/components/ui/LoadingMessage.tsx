import type { ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'

/** «Henter …» med spinner. role="status", så skjermlesere leser det opp uten å avbryte. */
export function LoadingMessage({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-ink-muted">
      {/* Spinner stopper automatisk ved «redusert bevegelse» (se index.css) */}
      <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
      {children}
    </p>
  )
}
