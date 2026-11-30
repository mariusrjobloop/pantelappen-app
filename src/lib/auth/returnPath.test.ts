import { describe, expect, it } from 'vitest'
import { DEFAULT_RETURN_PATH, safeReturnPath } from './returnPath'

describe('safeReturnPath', () => {
  it.each([
    ['/oversikt', '/oversikt'],
    ['/logg-inn', '/logg-inn'],
    ['/bli-med/ABCD2345?x=1', '/bli-med/ABCD2345?x=1'],
    ['/historikk#mars', '/historikk#mars'],
  ])('godtar intern sti %j', (input, expected) => {
    expect(safeReturnPath(input)).toBe(expected)
  })

  it.each([
    // Andre domener
    ['//evil.com'],
    ['///evil.com'],
    ['/\\evil.com'],
    ['\\\\evil.com'],
    ['https://evil.com'],
    ['http:evil.com'],
    ['javascript:alert(1)'],
    ['data:text/html,<script>alert(1)</script>'],
    // Kodet eller skjult skråstrek
    ['%2F%2Fevil.com'],
    ['/\t/evil.com'],
    ['/\n/evil.com'],
    [' /oversikt'],
    // Brukerinfo-triks: origin + «@evil.com» ville gitt vert evil.com
    ['@evil.com'],
    // Ikke en sti i det hele tatt
    ['oversikt'],
    [''],
  ])('avviser %j og gir standardsiden', (input) => {
    expect(safeReturnPath(input)).toBe(DEFAULT_RETURN_PATH)
  })

  it.each([[undefined], [null], [42], [{ pathname: '/oversikt' }], [['/oversikt']]])(
    'avviser verdier som ikke er tekst (%j)',
    (input) => {
      expect(safeReturnPath(input)).toBe(DEFAULT_RETURN_PATH)
    },
  )

  it('avviser veldig lange stier', () => {
    expect(safeReturnPath(`/${'a'.repeat(600)}`)).toBe(DEFAULT_RETURN_PATH)
  })

  it('bruker oppgitt reserveside', () => {
    expect(safeReturnPath('//evil.com', '/logg-inn')).toBe('/logg-inn')
  })

  it('normaliserer punktsegmenter uten å forlate domenet', () => {
    expect(safeReturnPath('/a/../oversikt')).toBe('/oversikt')
  })
})
