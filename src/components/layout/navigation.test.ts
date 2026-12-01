import { describe, expect, it } from 'vitest'
import { resolveNavItems } from './navigation'

const paths = (items: ReturnType<typeof resolveNavItems>) => items.map((item) => item.to)

describe('resolveNavItems', () => {
  it('leser får ikke Registrer, men alt annet', () => {
    expect(paths(resolveNavItems(false))).toEqual(['/oversikt', '/historikk', '/utgifter', '/konto'])
  })

  it('eier og redigerer får Registrer som fremhevet handling', () => {
    const register = resolveNavItems(true).find((item) => item.to === '/registrer')
    expect(register?.primary).toBe(true)
  })
})
