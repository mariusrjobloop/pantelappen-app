import { describe, expect, it } from 'vitest'
import { daysBetween, formatDateShort, formatKroner, oreToInput, parseKronerToOre, toIsoDate } from './format'

/** Intl bruker hardt mellomrom (U+00A0) og ekte minustegn. Normaliser for lesbare tester. */
const plain = (s: string) => s.replace(/\s/g, ' ').replace('−', '-')

describe('beløp', () => {
  it('formatKroner viser øre som kroner, med øre bare når de finnes', () => {
    const cases: [number, string][] = [
      [15000, '150 kr'],
      [0, '0 kr'],
      [234000, '2 340 kr'],
      [234050, '2 340,50 kr'],
      [5, '0,05 kr'],
      [-45000, '-450 kr'],
    ]
    for (const [ore, expected] of cases) {
      expect(plain(formatKroner(ore)), String(ore)).toBe(expected)
    }
  })

  it('parseKronerToOre tolker det folk skriver til hele øre', () => {
    const cases: [string, number][] = [
      ['150', 15000],
      ['150,5', 15050],
      ['150.50', 15050],
      ['0,29', 29],
      ['1 500', 150000],
      ['1 500', 150000], // hardt mellomrom, som Intl lager
      ['  320 kr ', 32000],
      ['320kr.', 32000],
      ['0', 0],
    ]
    for (const [input, ore] of cases) {
      expect(parseKronerToOre(input), JSON.stringify(input)).toBe(ore)
    }
  })

  it('parseKronerToOre avviser alt som kan gi feil beløp', () => {
    for (const input of ['', 'abc', '-50', '1,234', '1.500,00', '12,3,4', ',50', '50,']) {
      expect(parseKronerToOre(input), JSON.stringify(input)).toBeNull()
    }
  })

  it('oreToInput gir tekst som tolkes tilbake til samme beløp (redigering)', () => {
    const cases: [number, string][] = [
      [32000, '320'],
      [32050, '320,50'],
      [32005, '320,05'],
      [5, '0,05'],
      [150000, '1500'],
    ]
    for (const [ore, text] of cases) {
      expect(oreToInput(ore), String(ore)).toBe(text)
      expect(parseKronerToOre(oreToInput(ore)), String(ore)).toBe(ore)
    }
  })
})

describe('datoer', () => {
  it('toIsoDate bruker lokal dato, ikke UTC (sent på kvelden blir ikke i morgen)', () => {
    expect(toIsoDate(new Date(2026, 10, 24, 23, 59))).toBe('2026-11-24')
    expect(toIsoDate(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05')
  })

  it('daysBetween teller kalenderdager, også over årsskifte og sommertid', () => {
    expect(daysBetween('2026-11-24', '2026-11-24')).toBe(0)
    expect(daysBetween('2026-11-12', '2026-11-24')).toBe(12)
    expect(daysBetween('2025-12-31', '2026-01-01')).toBe(1)
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2) // overgang til sommertid
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2) // overgang til vintertid
  })

  it('formatDateShort viser året bare når det ikke er i år', () => {
    expect(formatDateShort('2026-11-12', '2026-11-24')).toBe('12. nov.')
    expect(formatDateShort('2025-11-12', '2026-11-24')).toBe('12. nov. 2025')
  })
})
