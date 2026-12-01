import { useNavigate } from 'react-router'
import { CirclePlus, LogOut, RotateCcw, UserRound, Wallet } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ButtonLink } from '../components/ui/ButtonLink'
import { Card } from '../components/ui/Card'
import { GroupSwitcher } from '../components/sections/account/GroupSwitcher'
import { InviteCard } from '../components/sections/account/InviteCard'
import { useActiveGroup } from '../hooks/useActiveGroup'
import { useAuth } from '../hooks/useAuth'
import { accountContent } from '../lib/content/account'
import { authText } from '../lib/content/auth'

/** /konto (bak RequireAuth og RequireGroup): tilgang, bytte kasse, invitasjon og utlogging. */
export function AccountPage() {
  const { user, signOut } = useAuth()
  const { activeGroup, canWrite, isOwner, refetch } = useActiveGroup()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    void navigate('/', { replace: true })
  }

  return (
    <>
      <PageHeader title={accountContent.title} />
      <div className="flex flex-col gap-6">
        <Card heading={authText.signedInAs(user?.email ?? '')} icon={UserRound} iconTone="yellow" className="max-w-2xl">
          <div className="mt-6 flex flex-col items-start gap-5">
            {activeGroup && canWrite && (
              <>
                <Alert tone="success" title={authText.canWrite(activeGroup.name)} />
                <ButtonLink to="/registrer" icon={CirclePlus} size="lg">
                  {authText.goToRegister}
                </ButtonLink>
              </>
            )}
            {activeGroup && !canWrite && (
              <Alert tone="info" title={authText.readOnly(activeGroup.name)}>
                <p>
                  {authText.userIdLabel}: <code className="font-semibold break-all select-all">{user?.id}</code>
                </p>
                <Button variant="secondary" icon={RotateCcw} onClick={refetch}>
                  {authText.recheck}
                </Button>
              </Alert>
            )}
            <Button variant="secondary" icon={LogOut} onClick={() => void handleSignOut()}>
              {authText.signOut}
            </Button>
          </div>
        </Card>

        <GroupSwitcher />

        {/* Bare eieren deler koden. Databasen gir den riktignok til alle medlemmer (se loggen for steg 4). */}
        {activeGroup && isOwner && <InviteCard group={activeGroup} />}

        <ButtonLink to="/kom-i-gang" variant="ghost" icon={Wallet} className="-ml-4">
          {accountContent.otherGroup}
        </ButtonLink>
      </div>
    </>
  )
}
