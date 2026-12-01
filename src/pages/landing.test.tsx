// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAuthState } from '../test/contexts'
import { fakeSupabase } from '../test/fakeSupabase'
import { renderRoute } from '../test/renderRoute'
import { landingContent } from '../lib/content/landing'
import { formatKroner } from '../lib/format'

vi.mock('../lib/supabase', async () => (await import('../test/fakeSupabase')).supabaseModuleMock)

beforeEach(() => fakeSupabase.reset())

const renderLanding = () => renderRoute('/', { auth: makeAuthState(null) })

describe('forsiden for utloggede', () => {
  it('har én h1 og seksjonene som h2 i riktig rekkefølge', () => {
    renderLanding()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(landingContent.hero.title)
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      landingContent.howItWorks.heading,
      landingContent.forClass.heading,
      landingContent.alsoFor.heading,
      landingContent.finalCta.heading,
    ])
  })

  it('hver seksjon har et tilgjengelig navn fra overskriften sin', () => {
    renderLanding()

    for (const heading of [landingContent.howItWorks.heading, landingContent.finalCta.heading]) {
      expect(screen.getByRole('region', { name: heading })).toBeInTheDocument()
    }
  })

  it('«Slik fungerer det» er en nummerert liste med tre steg', () => {
    renderLanding()

    const section = screen.getByRole('region', { name: landingContent.howItWorks.heading })
    const list = within(section).getByRole('list')
    expect(list.tagName).toBe('OL')
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    for (const step of landingContent.howItWorks.steps) {
      expect(within(list).getByRole('heading', { level: 3, name: step.title })).toBeInTheDocument()
    }
  })

  it('viser alle punktene for klassen og gruppene den passer for', () => {
    renderLanding()

    for (const feature of landingContent.forClass.features) {
      expect(screen.getByRole('heading', { level: 3, name: feature.title })).toBeInTheDocument()
    }
    const alsoFor = screen.getByRole('region', { name: landingContent.alsoFor.heading })
    expect(within(alsoFor).getAllByRole('listitem').map((li) => li.textContent)).toEqual(
      landingContent.alsoFor.groups.map((g) => g.label),
    )
  })

  it('alle «Kom i gang» går til /kom-i-gang og alle «Logg inn» til /logg-inn', () => {
    renderLanding()

    const startLinks = screen.getAllByRole('link', { name: landingContent.start })
    // Øverst og i den grønne flisen nederst
    expect(startLinks).toHaveLength(2)
    startLinks.forEach((link) => expect(link).toHaveAttribute('href', '/kom-i-gang'))

    // Øverst, nederst og i toppmenyen
    const loginLinks = screen.getAllByRole('link', { name: landingContent.login })
    expect(loginLinks).toHaveLength(3)
    loginLinks.forEach((link) => expect(link).toHaveAttribute('href', '/logg-inn'))
  })

  it('eksempelkortet er merket som eksempel og kan ikke klikkes', () => {
    renderLanding()

    const example = screen.getByRole('figure', { name: landingContent.example.caption })
    // textContent direkte: toHaveTextContent normaliserer hardt mellomrom i siden, men ikke i forventningen
    expect(example.textContent).toContain(formatKroner(landingContent.example.balanceOre))
    expect(within(example).queryAllByRole('link')).toHaveLength(0)
    expect(within(example).queryAllByRole('button')).toHaveLength(0)
    expect(within(example).queryAllByRole('heading')).toHaveLength(0)
  })

  it('eksempeltallene henger sammen: pant inn minus brukt er saldoen', () => {
    const { balanceOre, pantInOre, spentOre } = landingContent.example
    expect(pantInOre - spentOre).toBe(balanceOre)
  })

  it('har ingen bilder; ikonene er skjult for skjermlesere', () => {
    const { container } = renderLanding()

    expect(container.querySelectorAll('img')).toHaveLength(0)
    container.querySelectorAll('svg').forEach((svg) => {
      expect(svg.closest('[aria-hidden="true"]')).not.toBeNull()
    })
  })

  it('henter ingenting fra databasen', () => {
    renderLanding()

    expect(fakeSupabase.argsOf('from')).toEqual([])
    expect(fakeSupabase.argsOf('rpc')).toEqual([])
  })
})
