import { describe, expect, it } from 'vitest'
import { loginRedirectFor } from './loginRedirect'

describe('loginRedirectFor', () => {
  it('husker hele stien, med søk og anker', () => {
    expect(loginRedirectFor({ pathname: '/registrer', search: '?type=utgift', hash: '#skjema' })).toEqual({
      from: '/registrer?type=utgift#skjema',
      hadAuthError: false,
    })
  })

  it('tar feilen fra Google ut av stien og melder den i stedet', () => {
    const search = '?type=utgift&error=access_denied&error_code=403&error_description=Fake+text'
    expect(loginRedirectFor({ pathname: '/registrer', search, hash: '' })).toEqual({
      from: '/registrer?type=utgift',
      hadAuthError: true,
    })
  })

  it('gir ren sti når feilen var det eneste søket', () => {
    expect(loginRedirectFor({ pathname: '/oversikt', search: '?error=server_error', hash: '' }).from).toBe('/oversikt')
  })
})
