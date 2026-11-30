import { describe, expect, it } from 'vitest'
import { pickActiveGroup } from './activeGroup'
import { canWriteRole, isOwnerRole } from './roles'
import type { MemberGroup } from '../../types/models'

const klasse: MemberGroup = { id: 'g1', name: '7B', invite_code: 'ABCD2345', role: 'owner' }
const fotball: MemberGroup = { id: 'g2', name: 'Fotball', invite_code: 'EFGH6789', role: 'viewer' }

describe('pickActiveGroup', () => {
  it('bruker den lagrede kassen når brukeren er med i den', () => {
    expect(pickActiveGroup([klasse, fotball], 'g2')).toBe(fotball)
  })

  it('faller tilbake til den første når den lagrede kassen ikke er brukerens', () => {
    expect(pickActiveGroup([klasse, fotball], 'en-annens-kasse')).toBe(klasse)
  })

  it('faller tilbake til den første når ingenting er lagret', () => {
    expect(pickActiveGroup([klasse, fotball], null)).toBe(klasse)
  })

  it('gir null når brukeren ikke er med i noen kasse', () => {
    expect(pickActiveGroup([], 'g1')).toBeNull()
  })
})

describe('roller', () => {
  it('eier og redigerer kan skrive, bare eieren er eier', () => {
    const cases = [
      ['owner', true, true],
      ['editor', true, false],
      ['viewer', false, false],
      [null, false, false],
    ] as const
    for (const [role, write, owner] of cases) {
      expect(canWriteRole(role), `${role} kan skrive`).toBe(write)
      expect(isOwnerRole(role), `${role} er eier`).toBe(owner)
    }
  })
})
