import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { UsersRound } from 'lucide-react'
import { Alert } from '../../ui/Alert'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui/TextField'
import { useJoinGroup } from '../../../hooks/useGroupMutations'
import { onboardingContent, groupFormText } from '../../../lib/content/onboarding'
import { normalizeInviteCode } from '../../../lib/group/inviteCode'

const text = onboardingContent.join

/** Blir med i en kasse med en kode man har fått, og går til oversikten for den. */
export function JoinCodeForm() {
  const navigate = useNavigate()
  const joinGroup = useJoinGroup()
  const [code, setCode] = useState('')
  const [fieldError, setFieldError] = useState<string | undefined>()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    // Ugyldige koder sendes aldri til databasen
    const normalized = normalizeInviteCode(code)
    if (normalized === null) {
      setFieldError(groupFormText.codeInvalid)
      return
    }
    setFieldError(undefined)
    joinGroup.mutate(normalized, { onSuccess: () => void navigate('/oversikt', { replace: true }) })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
      {joinGroup.error && (
        <Alert title={groupFormText.errorTitle}>
          <p>{joinGroup.error.message}</p>
        </Alert>
      )}
      <TextField
        id="invite-code"
        label={text.codeLabel}
        hint={text.codeHint}
        error={fieldError}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <Button type="submit" size="lg" icon={UsersRound} disabled={joinGroup.isPending} className="w-fit">
        {joinGroup.isPending ? text.pending : text.submit}
      </Button>
    </form>
  )
}
