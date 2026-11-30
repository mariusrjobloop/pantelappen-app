import { describe, expect, it } from 'vitest'
import { resolveNavItems } from './navigation'

const paths = (items: ReturnType<typeof resolveNavItems>) => items.map((item) => item.to)

describe('resolveNavItems', () => {
  it('leser får ikke Registrer', () => {
    expect(paths(resolveNavItems(false, true))).not.toContain('/registrer')
  })

  it('eier og redigerer får Registrer som fremhevet handling', () => {
    const register = resolveNavItems(true, true).find((item) => item.to === '/registrer')
    expect(register?.primary).toBe(true)
  })
})
