import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowRight, Keyboard, UsersRound } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ButtonLink } from '../components/ui/ButtonLink'
import { Card } from '../components/ui/Card'
import { LoadingMessage } from '../components/ui/LoadingMessage'
import { GoogleSignInButton } from '../components/sections/auth/GoogleSignInButton'
import { useActiveGroup } from '../hooks/useActiveGroup'
import { useAuth } from '../hooks/useAuth'
import { useJoinGroup } from '../hooks/useGroupMutations'
import { authText } from '../lib/content/auth'
import { groupFormText, joinContent as text } from '../lib/content/onboarding'
import { formatInviteCode, normalizeInviteCode } from '../lib/group/inviteCode'

/**
 * /bli-med/:code, lenken eieren deler. Offentlig, så den også virker før innlogging.
 * Å åpne lenken endrer ingenting: brukeren må trykke «Bli med». Da kan ingen melde
 * andre inn i en kasse bare ved å få dem til å åpne en lenke.
 */
export function JoinPage() {
  const params = useParams()
  const [searchParams] = useSearchParams()
  const { status } = useAuth()
  const group = useActiveGroup()
  // Koden i adressen kan være hva som helst. Bare gyldige koder brukes videre.
  const code = normalizeInviteCode(params.code)

  if (code === null) {
    return (
      <>
        <PageHeader title={text.title} />
        <Alert title={text.invalidTitle}>
          <p>{text.invalidBody}</p>
          <ButtonLink to="/kom-i-gang" icon={Keyboard}>
            {text.enterCode}
          </ButtonLink>
        </Alert>
      </>
    )
  }

  if (status === 'loading') return <LoadingMessage>{authText.checking}</LoadingMessage>
  if (status === 'signedIn' && group.status === 'loading') return <LoadingMessage>{authText.loadingGroups}</LoadingMessage>

  const existing = group.groups.find((g) => g.invite_code === code)

  return (
    <>
      <PageHeader title={text.title} intro={text.invited(formatInviteCode(code))} />
      {status === 'signedOut' ? (
        <Card heading={text.signInHeading} icon={UsersRound} iconTone="yellow" className="max-w-xl">
          <p className="mt-4 text-ink-muted">{text.signInBody}</p>
          <p className="mt-2 text-ink-muted">{text.roleNote}</p>
          <div className="mt-6">
            <GoogleSignInButton returnTo={`/bli-med/${code}`} callbackError={searchParams.has('error')} />
          </div>
        </Card>
      ) : existing ? (
        <AlreadyMember groupId={existing.id} groupName={existing.name} />
      ) : (
        <ConfirmJoin code={code} />
      )}
    </>
  )
}

function ConfirmJoin({ code }: { code: string }) {
  const navigate = useNavigate()
  const joinGroup = useJoinGroup()

  const join = () => joinGroup.mutate(code, { onSuccess: () => void navigate('/oversikt', { replace: true }) })

  return (
    <Card heading={text.confirmHeading} icon={UsersRound} iconTone="yellow" className="max-w-xl">
      <p className="mt-4 text-ink-muted">{text.roleNote}</p>
      <div className="mt-6 flex flex-col items-start gap-4">
        {joinGroup.error && (
          <Alert title={groupFormText.errorTitle}>
            <p>{joinGroup.error.message}</p>
          </Alert>
        )}
        <Button size="lg" icon={UsersRound} disabled={joinGroup.isPending} onClick={join}>
          {joinGroup.isPending ? text.pending : text.confirm}
        </Button>
      </div>
    </Card>
  )
}

function AlreadyMember({ groupId, groupName }: { groupId: string; groupName: string }) {
  const navigate = useNavigate()
  const { setActiveGroupId } = useActiveGroup()

  const open = () => {
    setActiveGroupId(groupId)
    void navigate('/oversikt', { replace: true })
  }

  return (
    <Alert tone="info" title={text.alreadyMember(groupName)}>
      <Button icon={ArrowRight} onClick={open}>
        {text.goToGroup}
      </Button>
    </Alert>
  )
}
