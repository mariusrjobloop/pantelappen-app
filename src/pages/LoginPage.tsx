import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { CirclePlus, LogIn, LogOut, RotateCcw, UserRound } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ButtonLink } from '../components/ui/ButtonLink'
import { Card } from '../components/ui/Card'
import { TextField } from '../components/ui/TextField'
import { useActiveGroup } from '../hooks/useActiveGroup'
import { useAuth } from '../hooks/useAuth'
import { authText } from '../lib/content/auth'
import { loginContent } from '../lib/content/pages'

export function LoginPage() {
  const { status, user, signIn, signInWithGoogle, signOut } = useAuth()
  const group = useActiveGroup()

  if (status === 'loading') {
    return (
      <p role="status" className="text-ink-muted">
        {authText.checking}
      </p>
    )
  }

  if (status === 'signedIn' && user) {
    return (
      <>
        <PageHeader title={loginContent.signedInTitle} />
        <Card heading={authText.signedInAs(user.email ?? '')} icon={UserRound} iconTone="yellow" className="max-w-2xl">
          <div className="mt-6 flex flex-col items-start gap-5">
            {group.status === 'loading' && (
              <p role="status" className="text-ink-muted">
                {authText.checking}
              </p>
            )}
            {group.status === 'ready' && group.canWrite && group.activeGroup && (
              <>
                <Alert tone="success" title={authText.canWrite(group.activeGroup.name)} />
                <ButtonLink to="/registrer" icon={CirclePlus} size="lg">
                  {authText.goToRegister}
                </ButtonLink>
              </>
            )}
            {(group.status === 'error' || (group.status === 'ready' && !group.canWrite)) && (
              <Alert
                title={
                  group.status === 'error'
                    ? authText.accessCheckFailed
                    : group.activeGroup
                      ? authText.readOnly(group.activeGroup.name)
                      : authText.noGroup
                }
              >
                {group.error && <code className="text-ink-muted">{group.error.message}</code>}
                <p>
                  {authText.userIdLabel}: <code className="font-semibold break-all select-all">{user.id}</code>
                </p>
                <Button variant="secondary" icon={RotateCcw} onClick={group.refetch}>
                  {authText.recheck}
                </Button>
              </Alert>
            )}
            <Button variant="secondary" icon={LogOut} onClick={() => void signOut()}>
              {authText.signOut}
            </Button>
          </div>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader title={loginContent.title} intro={loginContent.intro} />
      <LoginForm signIn={signIn} signInWithGoogle={signInWithGoogle} />
    </>
  )
}

/**
 * Midlertidig (steg 1): tilbake til denne siden, som da viser Konto. Der ser man om
 * Google-kontoen ble koblet til samme bruker (skrivetilgang beholdt). Blir «fra»-siden i steg 4.
 */
const GOOGLE_RETURN_PATH = '/logg-inn'

type LoginFormProps = {
  signIn: ReturnType<typeof useAuth>['signIn']
  signInWithGoogle: ReturnType<typeof useAuth>['signInWithGoogle']
}

function LoginForm({ signIn, signInWithGoogle }: LoginFormProps) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [googleError, setGoogleError] = useState<string | null>(null)
  const [googlePending, setGooglePending] = useState(false)

  // Supabase legger ?error=… i adressen når Google-innloggingen avbrytes eller feiler.
  // Vis bare en fast tekst, aldri teksten fra adressen.
  const googleMessage = googleError ?? (searchParams.has('error') ? authText.googleCallbackError : null)

  const handleGoogle = async () => {
    setGooglePending(true)
    setGoogleError(null)
    const result = await signInWithGoogle(GOOGLE_RETURN_PATH)
    // Ved suksess forlater nettleseren siden, så knappen blir stående som «Sender deg …».
    if (!result.ok) {
      setGooglePending(false)
      setGoogleError(result.error)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (email.trim() === '' || password === '') {
      setError(authText.missingFields)
      return
    }
    setPending(true)
    setError(null)
    const result = await signIn(email.trim(), password)
    setPending(false)
    if (result.ok) {
      void navigate('/registrer')
    } else {
      setError(result.error)
    }
  }

  return (
    <Card heading={authText.formHeading} icon={LogIn} className="max-w-xl">
      <div className="mt-6 flex flex-col gap-4">
        {googleMessage && (
          <Alert title={authText.errorTitle}>
            <p>{googleMessage}</p>
          </Alert>
        )}
        <Button size="lg" icon={LogIn} disabled={googlePending} onClick={() => void handleGoogle()} className="w-fit">
          {googlePending ? authText.googlePending : authText.google}
        </Button>
      </div>

      <p className="mt-8 border-t-2 border-border/40 pt-6 font-semibold text-ink-muted">{authText.passwordDivider}</p>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-4 flex flex-col gap-6">
        {error && (
          <Alert title={authText.errorTitle}>
            <p>{error}</p>
          </Alert>
        )}
        <TextField
          id="login-email"
          type="email"
          label={authText.email}
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          id="login-password"
          type="password"
          label={authText.password}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" size="lg" icon={LogIn} disabled={pending} className="w-fit">
          {pending ? authText.submitting : authText.submit}
        </Button>
      </form>
    </Card>
  )
}
