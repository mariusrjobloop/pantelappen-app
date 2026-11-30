import { describe, expect, it } from 'vitest'
import { computeSummary, filterByMonth, listMonths, pantToTransaction, recentTransactions } from './stats'
import type { Expense, PantEntry } from '../types/models'

const base = { group_id: 'g1', updated_at: '', deleted_at: null }

function pant(id: string, amount_ore: number, pant_date: string, created_at = `${pant_date}T12:00:00Z`): PantEntry {
  return { ...base, id, amount_ore, pant_date, note: null, created_at }
}

function expense(id: string, amount_ore: number, spent_date: string, description = 'Pizza'): Expense {
  return { ...base, id, amount_ore, spent_date, description, created_at: `${spent_date}T12:00:00Z` }
}

const TODAY = '2026-11-24'

describe('computeSummary', () => {
  it('en tom kasse gir nuller, ikke NaN', () => {
    expect(computeSummary([], [], TODAY)).toEqual({
      totalPantOre: 0,
      totalSpentOre: 0,
      balanceOre: 0,
      pantCount: 0,
      lastPantDate: null,
      daysSinceLastPant: null,
      estimatedBags: 0,
    })
  })

  it('saldo er pant minus utgifter, og kan bli negativ', () => {
    const s = computeSummary(
      [pant('a', 300000, '2026-11-01'), pant('b', 14000, '2026-11-12')],
      [expense('x', 80000, '2026-11-08')],
      TODAY,
    )
    expect([s.totalPantOre, s.totalSpentOre, s.balanceOre, s.pantCount]).toEqual([314000, 80000, 234000, 2])

    const negative = computeSummary([pant('a', 10000, TODAY)], [expense('x', 25000, TODAY)], TODAY)
    expect(negative.balanceOre).toBe(-15000)
  })

  it('finner siste pantedato uansett rekkefølge, og teller dager siden', () => {
    const s = computeSummary(
      [pant('a', 100, '2026-11-12'), pant('b', 100, '2026-10-01'), pant('c', 100, '2026-11-03')],
      [],
      TODAY,
    )
    expect(s.lastPantDate).toBe('2026-11-12')
    expect(s.daysSinceLastPant).toBe(12)
    expect(computeSummary([pant('a', 100, TODAY)], [], TODAY).daysSinceLastPant).toBe(0)
  })

  it('estimerer sekker med 300 kr per sekk', () => {
    expect(computeSummary([pant('a', 314000, TODAY)], [], TODAY).estimatedBags).toBeCloseTo(10.467, 3)
  })
})

describe('recentTransactions', () => {
  it('fletter pant og utgifter, nyeste dato først, og samme dato etter registreringstid', () => {
    const list = recentTransactions(
      [
        pant('p1', 100, '2026-11-01'),
        pant('tidlig', 100, TODAY, '2026-11-24T08:00:00Z'),
        pant('sen', 100, TODAY, '2026-11-24T15:00:00Z'),
      ],
      [expense('e1', 100, '2026-11-08', 'Pizzafredag')],
      5,
    )
    expect(list.map((t) => [t.id, t.kind])).toEqual([
      ['sen', 'pant'],
      ['tidlig', 'pant'],
      ['e1', 'expense'],
      ['p1', 'pant'],
    ])
    expect(list[2].text).toBe('Pizzafredag')
  })
})

describe('måneder (filter i historikken)', () => {
  const rows = [
    pant('a', 100, '2026-11-12'),
    pant('b', 100, '2026-11-01'),
    pant('c', 100, '2026-10-31'),
    pant('d', 100, '2025-12-15'),
  ].map(pantToTransaction)

  it('listMonths gir unike måneder, nyeste først, og filterByMonth gir bare den måneden', () => {
    expect(listMonths(rows)).toEqual(['2026-11', '2026-10', '2025-12'])
    expect(filterByMonth(rows, '2026-11').map((r) => r.id)).toEqual(['a', 'b'])
    expect(filterByMonth(rows, '2026-09')).toEqual([])
    expect(filterByMonth(rows, null)).toHaveLength(4)
  })
})
