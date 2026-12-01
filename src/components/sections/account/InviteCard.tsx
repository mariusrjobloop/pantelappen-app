import { useState } from 'react'
import { Copy, UserPlus } from 'lucide-react'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { accountContent as text } from '../../../lib/content/account'
import { formatInviteCode, inviteLinkFor } from '../../../lib/group/inviteCode'
import type { MemberGroup } from '../../../types/models'

type CopyState = 'idle' | 'copied' | 'failed'

/** Kode og lenke eieren deler for å invitere lesere. */
export function InviteCard({ group }: { group: MemberGroup }) {
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const link = inviteLinkFor(window.location.origin, group.invite_code)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopyState('copied')
    } catch {
      // Utilgjengelig utenfor https/localhost, eller nektet av nettleseren
      setCopyState('failed')
    }
  }

  return (
    <Card heading={text.inviteHeading(group.name)} icon={UserPlus} iconTone="pink" className="max-w-2xl">
      <p className="mt-4 max-w-prose text-ink-muted">{text.inviteBody}</p>
      <dl className="mt-6 grid gap-4">
        <div>
          <dt className="font-semibold">{text.codeLabel}</dt>
          <dd className="font-display text-3xl font-bold tracking-wider select-all">
            {formatInviteCode(group.invite_code)}
          </dd>
        </div>
        <div>
          <dt className="font-semibold">{text.linkLabel}</dt>
          <dd className="break-all select-all">{link}</dd>
        </div>
      </dl>
      <div className="mt-6 flex flex-col items-start gap-3">
        <Button variant="secondary" icon={Copy} onClick={() => void copy()}>
          {text.copyLink}
        </Button>
        <p role="status" className="text-ink-muted">
          {copyState === 'copied' && text.copied}
          {copyState === 'failed' && text.copyFailed}
        </p>
      </div>
    </Card>
  )
}
