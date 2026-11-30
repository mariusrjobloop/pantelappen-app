import { describe, expect, it } from 'vitest'
import { DEFAULT_RETURN_PATH, safeReturnPath } from './returnPath'

// Alle tilfellene sjekkes, men samlet i få tester. Feiler én, står inputen i meldingen.

describe('safeReturnPath', () => {
  it('godtar interne stier', () => {
    for (const path of ['/oversikt', '/logg-inn', '/bli-med/ABCD2345?x=1', '/historikk#mars']) {
      expect(safeReturnPath(path), path).toBe(path)
    }
  })

  it('avviser andre domener og triks, og gir standardsiden', () => {
    const attacks = [
      // Andre domener
      '//evil.com',
      '///evil.com',
      '/\\evil.com',
      '\\\\evil.com',
      'https://evil.com',
      'http:evil.com',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      // Kodet eller skjult skråstrek
      '%2F%2Fevil.com',
      '/\t/evil.com',
      '/\n/evil.com',
      ' /oversikt',
      // Brukerinfo-triks: origin + «@evil.com» ville gitt vert evil.com
      '@evil.com',
      // Ikke en sti i det hele tatt
      'oversikt',
      '',
      // Veldig lang
      `/${'a'.repeat(600)}`,
    ]
    for (const input of attacks) {
      expect(safeReturnPath(input), JSON.stringify(input)).toBe(DEFAULT_RETURN_PATH)
    }
  })

  it('avviser verdier som ikke er tekst', () => {
    for (const input of [undefined, null, 42, { pathname: '/oversikt' }, ['/oversikt']]) {
      expect(safeReturnPath(input), JSON.stringify(input)).toBe(DEFAULT_RETURN_PATH)
    }
  })

  it('bruker oppgitt reserveside', () => {
    expect(safeReturnPath('//evil.com', '/logg-inn')).toBe('/logg-inn')
  })

  it('normaliserer punktsegmenter uten å forlate domenet', () => {
    expect(safeReturnPath('/a/../oversikt')).toBe('/oversikt')
  })
})
