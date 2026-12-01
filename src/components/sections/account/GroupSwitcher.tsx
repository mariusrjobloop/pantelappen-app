import { Wallet } from 'lucide-react'
import { Card } from '../../ui/Card'
import { Select } from '../../ui/Select'
import { useActiveGroup } from '../../../hooks/useActiveGroup'
import { accountContent, roleLabels } from '../../../lib/content/account'

/** Bytter hvilken kasse appen viser. Vises bare når brukeren er med i flere. */
export function GroupSwitcher() {
  const { groups, activeGroup, setActiveGroupId } = useActiveGroup()
  if (groups.length < 2 || !activeGroup) return null

  return (
    <Card heading={accountContent.switcherHeading} icon={Wallet} className="max-w-2xl">
      <div className="mt-6 max-w-sm">
        <Select
          id="active-group"
          label={accountContent.switcherLabel}
          value={activeGroup.id}
          onChange={(e) => setActiveGroupId(e.target.value)}
        >
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {`${group.name} (${roleLabels[group.role]})`}
            </option>
          ))}
        </Select>
      </div>
    </Card>
  )
}
