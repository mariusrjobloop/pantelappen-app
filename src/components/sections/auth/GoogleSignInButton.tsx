import { useState } from 'react'
import { LogIn } from 'lucide-react'
import { Alert } from '../../ui/Alert'
import { Button } from '../../ui/Button'
import { useAuth } from '../../../hooks/useAuth'
import { authText } from '../../../lib/content/auth'

type GoogleSignInButtonProps = {
  /** Hvor man kommer etter innloggingen. Sjekkes med safeReturnPath i signInWithGoogle. */
  returnTo: string
  /** true når Google-innloggingen nettopp ble avbrutt eller feilet (?error=… i adressen). */
  callbackError?: boolean
}

export function GoogleSignInButton({ returnTo, callbackError = false }: GoogleSignInButtonProps) {
  const { signInWithGoogle } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const message = error ?? (callbackError ? authText.googleCallbackError : null)

  const handleClick = async () => {
    setPending(true)
    setError(null)
    const result = await signInWithGoogle(returnTo)
    // Ved suksess forlater nettleseren siden, så knappen blir stående som «Sender deg …».
    if (!result.ok) {
      setPending(false)
      setError(result.error)
    }
  }

  return (
    <div className="flex flex-col items-start gap-4">
      {message && (
        <Alert title={authText.errorTitle}>
          <p>{message}</p>
        </Alert>
      )}
      <Button size="lg" icon={LogIn} disabled={pending} onClick={() => void handleClick()}>
        {pending ? authText.googlePending : authText.google}
      </Button>
    </div>
  )
}
