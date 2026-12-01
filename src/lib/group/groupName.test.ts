import { describe, expect, it } from 'vitest'
import { MAX_GROUP_NAME_LENGTH, validateGroupName } from './groupName'

describe('validateGroupName', () => {
  it('fjerner mellomrom foran og bak, som CHECK-regelen i databasen krever', () => {
    expect(validateGroupName('  7B  ')).toEqual({ name: '7B' })
  })

  it('avviser tomme navn og navn som bare er mellomrom', () => {
    for (const input of ['', '   ', '\t\n']) {
      expect(validateGroupName(input), JSON.stringify(input)).toHaveProperty('error')
    }
  })

  it('godtar 60 tegn, men ikke 61, og teller en emoji som ett tegn (som char_length)', () => {
    expect(validateGroupName('a'.repeat(MAX_GROUP_NAME_LENGTH))).toHaveProperty('name')
    expect(validateGroupName('a'.repeat(MAX_GROUP_NAME_LENGTH + 1))).toHaveProperty('error')
    // 🍾 er to UTF-16-enheter i JavaScript, men ett tegn for Postgres
    expect(validateGroupName('🍾'.repeat(MAX_GROUP_NAME_LENGTH))).toHaveProperty('name')
    expect(validateGroupName('🍾'.repeat(MAX_GROUP_NAME_LENGTH + 1))).toHaveProperty('error')
  })

  it('lar HTML og SQL være vanlig tekst (React og databasen behandler det som tekst)', () => {
    expect(validateGroupName("'); drop table public.pant_entries; --")).toEqual({
      name: "'); drop table public.pant_entries; --",
    })
  })
})
