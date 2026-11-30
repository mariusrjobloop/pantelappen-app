import { describe, expect, it } from 'vitest'
import { validateAmount, validateDate, validateExpenseForm, validatePantForm } from './validation'

const TODAY = '2026-11-24'

describe('validateAmount', () => {
  it('godtar gyldige beløp opp til grensen og gir øre', () => {
    expect(validateAmount('320')).toEqual({ ore: 32000 })
    expect(validateAmount('320,50')).toEqual({ ore: 32050 })
    expect(validateAmount('100000')).toEqual({ ore: 10_000_000 })
  })

  it('avviser tomt, ikke-tall, null og over 100 000 kr med forståelig melding', () => {
    const cases: [string, string][] = [
      ['', 'Skriv inn et beløp.'],
      ['   ', 'Skriv inn et beløp.'],
      ['abc', 'Beløpet må være et tall, f.eks. 320 eller 320,50.'],
      ['-50', 'Beløpet må være et tall, f.eks. 320 eller 320,50.'],
      ['0,00', 'Beløpet må være større enn 0 kr.'],
      ['100000,01', 'Beløpet kan ikke være mer enn 100 000 kr.'],
    ]
    for (const [input, message] of cases) {
      const result = validateAmount(input)
      expect('error' in result && result.error.replace(/\s/g, ' '), JSON.stringify(input)).toBe(message)
    }
  })
})

describe('validateDate', () => {
  it('godtar i dag og tidligere datoer', () => {
    expect(validateDate(TODAY, TODAY)).toBeNull()
    expect(validateDate('2026-01-15', TODAY)).toBeNull()
  })

  it('avviser tom, ugyldig, fremtidig og for gammel dato', () => {
    expect(validateDate('', TODAY)).toBe('Velg en dato.')
    expect(validateDate('24.11.2026', TODAY)).toBe('Datoen er ugyldig.')
    expect(validateDate('2026-11-25', TODAY)).toBe('Datoen kan ikke være frem i tid.')
    expect(validateDate('0202-11-24', TODAY)).toBe('Datoen kan ikke være før 2020-01-01.')
  })
})

describe('validatePantForm', () => {
  it('gir ryddige data klare for databasen, med tomt notat som null', () => {
    expect(validatePantForm({ amount: '320,50', date: TODAY, note: '  to sekker ' }, TODAY)).toEqual({
      ok: true,
      data: { amount_ore: 32050, pant_date: TODAY, note: 'to sekker' },
    })
    const empty = validatePantForm({ amount: '100', date: TODAY, note: '   ' }, TODAY)
    expect(empty.ok && empty.data.note).toBeNull()
  })

  it('samler alle feil på én gang', () => {
    const r = validatePantForm({ amount: '', date: '', note: 'x'.repeat(501) }, TODAY)
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(['amount', 'date', 'note'])
  })
})

describe('validateExpenseForm', () => {
  it('gir ryddige data klare for databasen', () => {
    expect(validateExpenseForm({ amount: '450', date: TODAY, description: ' Pizza ' }, TODAY)).toEqual({
      ok: true,
      data: { amount_ore: 45000, spent_date: TODAY, description: 'Pizza' },
    })
  })

  it('krever beskrivelse på 1–200 tegn', () => {
    const blank = validateExpenseForm({ amount: '450', date: TODAY, description: '  ' }, TODAY)
    expect(!blank.ok && blank.errors).toEqual({ description: 'Skriv hva pengene ble brukt på.' })
    const long = validateExpenseForm({ amount: '450', date: TODAY, description: 'x'.repeat(201) }, TODAY)
    expect(!long.ok && long.errors.description).toBe('Beskrivelsen kan være maks 200 tegn.')
  })
})
