import { Navigate, Outlet } from 'react-router'
import { RotateCcw } from 'lucide-react'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { LoadingMessage } from '../ui/LoadingMessage'
import { useActiveGroup } from '../../hooks/useActiveGroup'
import { authText } from '../../lib/content/auth'
import { dataStatusText } from '../../lib/content/common'

/**
 * Rutevakt: bare for dem som er med i minst én kasse. Andre sendes til /kom-i-gang.
 * Må ligge inni <RequireAuth>. Som RequireAuth styrer den bare visningen; RLS beskytter dataene.
 */
export function RequireGroup() {
  const group = useActiveGroup()

  if (group.status === 'loading') return <LoadingMessage>{authText.loadingGroups}</LoadingMessage>

  // Har vi en kasse, vises den, også om en ny henting i bakgrunnen feilet
  if (group.activeGroup) return <Outlet />

  if (group.status === 'error') {
    return (
      <Alert title={authText.accessCheckFailed}>
        <p>{dataStatusText.error.body}</p>
        {group.error && (
          <details>
            <summary className="cursor-pointer">{dataStatusText.error.detailsLabel}</summary>
            <code className="mt-2 block text-ink-muted">{group.error.message}</code>
          </details>
        )}
        <Button icon={RotateCcw} onClick={group.refetch}>
          {dataStatusText.error.retry}
        </Button>
      </Alert>
    )
  }

  return <Navigate to="/kom-i-gang" replace />
}
