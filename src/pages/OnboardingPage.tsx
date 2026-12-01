import { useNavigate } from 'react-router'
import { ArrowLeft, CirclePlus, LogOut, UsersRound } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { ButtonLink } from '../components/ui/ButtonLink'
import { Card } from '../components/ui/Card'
import { CreateGroupForm } from '../components/sections/onboarding/CreateGroupForm'
import { JoinCodeForm } from '../components/sections/onboarding/JoinCodeForm'
import { useActiveGroup } from '../hooks/useActiveGroup'
import { useAuth } from '../hooks/useAuth'
import { authText } from '../lib/content/auth'
import { onboardingContent as text } from '../lib/content/onboarding'

/** /kom-i-gang (bak RequireAuth). Hit kommer innloggede uten kasse, eller de som vil ha en til. */
export function OnboardingPage() {
  const { user, signOut } = useAuth()
  const { activeGroup } = useActiveGroup()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    void navigate('/', { replace: true })
  }

  return (
    <>
      <PageHeader title={text.title} intro={text.intro} />
      {activeGroup && (
        <ButtonLink to="/oversikt" variant="ghost" icon={ArrowLeft} className="-mt-4 mb-6 -ml-4">
          {text.backToGroup}
        </ButtonLink>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card heading={text.create.heading} icon={CirclePlus} iconTone="green">
          <p className="mt-4 text-ink-muted">{text.create.body}</p>
          <CreateGroupForm />
        </Card>
        <Card heading={text.join.heading} icon={UsersRound} iconTone="yellow">
          <p className="mt-4 text-ink-muted">{text.join.body}</p>
          <JoinCodeForm />
        </Card>
      </div>

      {/* Uten kasse finnes ingen Konto-side, så utlogging må ligge her. Nyttig ved feil Google-konto. */}
      <div className="mt-10 flex flex-wrap items-center gap-3 text-ink-muted">
        <p>{text.signedInAs(user?.email ?? '')}</p>
        <Button variant="ghost" icon={LogOut} onClick={() => void handleSignOut()}>
          {authText.signOut}
        </Button>
      </div>
    </>
  )
}
