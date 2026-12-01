import { describe, expect, it } from 'vitest'
import { formatInviteCode, normalizeInviteCode } from './inviteCode'

describe('formatInviteCode', () => {
  it('viser koden med bindestrek, og den kan leses inn igjen', () => {
    expect(formatInviteCode('ABCD2345')).toBe('ABCD-2345')
    expect(normalizeInviteCode(formatInviteCode('ABCD2345'))).toBe('ABCD2345')
  })
})

describe('normalizeInviteCode', () => {
  it('godtar gyldige koder, også med små bokstaver, mellomrom og bindestrek', () => {
    const cases: [string, string][] = [
      ['ABCD2345', 'ABCD2345'],
      [' abcd-2345 ', 'ABCD2345'],
      ['abcd 2345', 'ABCD2345'],
    ]
    for (const [input, expected] of cases) {
      expect(normalizeInviteCode(input), JSON.stringify(input)).toBe(expected)
    }
  })

  it('avviser feil lengde, tegn som kan forveksles, injeksjon og manglende verdi', () => {
    const invalid = [
      'ABCD234', // for kort
      'ABCD23456', // for lang
      '',
      'ABCD2340', // 0
      'ABCD234O', // O
      'ABCD2341', // 1
      'ABCD234I', // I
      "' or '1'='1", // SQL-injeksjon
      "'; drop table--",
      'ABCD2345,id.neq.0', // PostgREST-filter
      '<b>ABCD</b>', // HTML
      'ABCD​2345', // skjult tegn
      undefined,
      null,
    ]
    for (const input of invalid) {
      expect(normalizeInviteCode(input), JSON.stringify(input)).toBeNull()
    }
  })
})
