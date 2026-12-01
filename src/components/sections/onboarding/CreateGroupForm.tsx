import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { CirclePlus } from 'lucide-react'
import { Alert } from '../../ui/Alert'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui/TextField'
import { useCreateGroup } from '../../../hooks/useGroupMutations'
import { onboardingContent, groupFormText } from '../../../lib/content/onboarding'
import { validateGroupName } from '../../../lib/group/groupName'

const text = onboardingContent.create

/** Oppretter en kasse og går til oversikten for den. */
export function CreateGroupForm() {
  const navigate = useNavigate()
  const createGroup = useCreateGroup()
  const [name, setName] = useState('')
  const [fieldError, setFieldError] = useState<string | undefined>()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const result = validateGroupName(name)
    if ('error' in result) {
      setFieldError(result.error)
      return
    }
    setFieldError(undefined)
    createGroup.mutate(result.name, { onSuccess: () => void navigate('/oversikt', { replace: true }) })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
      {createGroup.error && (
        <Alert title={groupFormText.errorTitle}>
          <p>{createGroup.error.message}</p>
        </Alert>
      )}
      <TextField
        id="group-name"
        label={text.nameLabel}
        hint={text.nameHint}
        error={fieldError}
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Button type="submit" size="lg" icon={CirclePlus} disabled={createGroup.isPending} className="w-fit">
        {createGroup.isPending ? text.pending : text.submit}
      </Button>
    </form>
  )
}
