import { Navigate, useLocation, useSearchParams } from 'react-router'
import { LogIn } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Alert } from '../components/ui/Alert'
import { Card } from '../components/ui/Card'
import { LoadingMessage } from '../components/ui/LoadingMessage'
import { GoogleSignInButton } from '../components/sections/auth/GoogleSignInButton'
import type { LoginRedirectState } from '../components/layout/RequireAuth'
import { useAuth } from '../hooks/useAuth'
import { safeReturnPath } from '../lib/auth/returnPath'
import { authText } from '../lib/content/auth'
import { dataStatusText } from '../lib/content/common'
import { loginContent } from '../lib/content/pages'
import { isSupabaseConfigured } from '../lib/supabase'

/** /logg-inn. Kommer man fra en beskyttet side (RequireAuth), sendes man tilbake dit etterpå. */
export function LoginPage() {
  const { status } = useAuth()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  // Router-state kan i prinsippet settes av hvem som helst, så stien sjekkes alltid
  const returnTo = safeReturnPath((location.state as Partial<LoginRedirectState> | null)?.from)

  if (status === 'loading') return <LoadingMessage>{authText.checking}</LoadingMessage>
  if (status === 'signedIn') return <Navigate to={returnTo} replace />

  return (
    <>
      <PageHeader title={loginContent.title} intro={loginContent.intro} />
      {isSupabaseConfigured ? (
        <Card heading={authText.formHeading} icon={LogIn} className="max-w-xl">
          <div className="mt-6">
            <GoogleSignInButton returnTo={returnTo} callbackError={searchParams.has('error')} />
          </div>
        </Card>
      ) : (
        <Alert title={dataStatusText.notConfigured.title}>
          <p>{dataStatusText.notConfigured.body}</p>
        </Alert>
      )}
    </>
  )
}
