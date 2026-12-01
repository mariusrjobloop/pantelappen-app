// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAuthState, makeGroupState, testGroup } from './test/contexts'
import { fakeSupabase } from './test/fakeSupabase'
import { renderRoute } from './test/renderRoute'
import { authText } from './lib/content/auth'
import { registerText } from './lib/content/forms'
import { landingContent } from './lib/content/landing'
import { onboardingContent } from './lib/content/onboarding'
import { dashboardContent, loginContent, notFoundContent } from './lib/content/pages'
import { dashboardText } from './lib/content/dashboard'
import type { MemberGroup } from './types/models'

vi.mock('./lib/supabase', async () => (await import('./test/fakeSupabase')).supabaseModuleMock)

// Ukediagrammet på oversikten måler bredden sin. jsdom har ikke ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
)

beforeEach(() => fakeSupabase.reset())

const signedOut = (overrides = {}) => makeAuthState(null, overrides)
const noGroups = makeGroupState({ activeGroup: null })
const viewerGroup: MemberGroup = { ...testGroup, role: 'viewer' }

describe('RequireAuth: bare for innloggede', () => {
  it('sender utloggede til /logg-inn, og Google-innloggingen kommer tilbake til samme side', async () => {
    const signInWithGoogle = vi.fn(async () => ({ ok: true as const }))
    const { router } = renderRoute('/registrer?type=utgift', { auth: signedOut({ signInWithGoogle }) })

    await screen.findByRole('heading', { level: 1, name: loginContent.title })
    expect(router.state.location.pathname).toBe('/logg-inn')

    fireEvent.click(screen.getByRole('button', { name: authText.google }))
    expect(signInWithGoogle).toHaveBeenCalledWith('/registrer?type=utgift')
  })

  it('viser «Sjekker innlogging» og venter mens innloggingen lastes', () => {
    const { router } = renderRoute('/oversikt', { auth: signedOut({ status: 'loading' }) })

    expect(screen.getByRole('status')).toHaveTextContent(authText.checking)
    expect(router.state.location.pathname).toBe('/oversikt')
  })

  it('viser fast feiltekst når Google-innloggingen ble avbrutt, aldri teksten fra adressen', async () => {
    const signInWithGoogle = vi.fn(async () => ({ ok: true as const }))
    renderRoute('/oversikt?error=access_denied&error_description=Ring+0000+for+hjelp', {
      auth: signedOut({ signInWithGoogle }),
    })

    expect(await screen.findByText(authText.googleCallbackError)).toBeInTheDocument()
    expect(screen.queryByText(/Ring 0000/)).not.toBeInTheDocument()

    // Feilen blir ikke med i «tilbake til»-stien
    fireEvent.click(screen.getByRole('button', { name: authText.google }))
    expect(signInWithGoogle).toHaveBeenCalledWith('/oversikt')
  })

  it('/logg-inn sender aldri videre til et annet domene', async () => {
    const signInWithGoogle = vi.fn(async () => ({ ok: true as const }))
    renderRoute({ pathname: '/logg-inn', state: { from: '//evil.com/stjel' } }, { auth: signedOut({ signInWithGoogle }) })

    fireEvent.click(await screen.findByRole('button', { name: authText.google }))
    expect(signInWithGoogle).toHaveBeenCalledWith('/oversikt')
  })

  it('/logg-inn sender en innlogget bruker videre til siden hen kom fra', async () => {
    const { router } = renderRoute({ pathname: '/logg-inn', state: { from: '/historikk' } })

    await waitFor(() => expect(router.state.location.pathname).toBe('/historikk'))
  })
})

describe('RequireGroup: bare for dem som er med i en kasse', () => {
  it('sender innloggede uten kasse til /kom-i-gang', async () => {
    const { router } = renderRoute('/oversikt', { group: noGroups })

    await screen.findByRole('heading', { level: 1, name: onboardingContent.title })
    expect(router.state.location.pathname).toBe('/kom-i-gang')
  })

  it('venter mens kassene hentes', () => {
    const { router } = renderRoute('/historikk', { group: makeGroupState({ status: 'loading', activeGroup: null }) })

    expect(screen.getByRole('status')).toHaveTextContent(authText.loadingGroups)
    expect(router.state.location.pathname).toBe('/historikk')
  })

  it('viser feil med «Prøv igjen» når kassene ikke kan hentes, i stedet for å sende til /kom-i-gang', async () => {
    const refetch = vi.fn()
    const { router } = renderRoute('/historikk', {
      group: makeGroupState({ status: 'error', error: new Error('nettverksfeil'), activeGroup: null, refetch }),
    })

    expect(screen.getByRole('alert')).toHaveTextContent(authText.accessCheckFailed)
    expect(router.state.location.pathname).toBe('/historikk')
    fireEvent.click(screen.getByRole('button', { name: 'Prøv igjen' }))
    expect(refetch).toHaveBeenCalled()
  })
})

describe('forsiden /', () => {
  it('viser forsiden for utloggede, med én h1 og knapper for å komme i gang og logge inn', () => {
    renderRoute('/', { auth: signedOut() })

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const startLinks = screen.getAllByRole('link', { name: landingContent.start })
    expect(startLinks.length).toBeGreaterThan(0)
    startLinks.forEach((link) => expect(link).toHaveAttribute('href', '/kom-i-gang'))
    // Både i toppen og på siden
    const loginLinks = screen.getAllByRole('link', { name: landingContent.login })
    expect(loginLinks.length).toBeGreaterThan(0)
    loginLinks.forEach((link) => expect(link).toHaveAttribute('href', '/logg-inn'))
  })

  it('sender innloggede til oversikten', async () => {
    const { router } = renderRoute('/')

    await waitFor(() => expect(router.state.location.pathname).toBe('/oversikt'))
  })
})

describe('leser', () => {
  const viewer = makeGroupState({ activeGroup: viewerGroup })

  it('ser ikke Registrer i menyen (men eieren gjør det)', async () => {
    renderRoute('/historikk', { group: viewer })
    await screen.findAllByRole('link', { name: 'Historikk' })
    expect(screen.queryAllByRole('link', { name: 'Registrer' })).toHaveLength(0)
  })

  it('eieren ser Registrer i menyen (kontroll på at testen over kan feile)', async () => {
    renderRoute('/historikk')
    expect((await screen.findAllByRole('link', { name: 'Registrer' })).length).toBeGreaterThan(0)
  })

  it('får «ingen tilgang» på /registrer i stedet for skjemaet', async () => {
    renderRoute('/registrer', { group: viewer })

    expect(await screen.findByText(registerText.noPermission)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: registerText.savePant })).not.toBeInTheDocument()
  })

  it('ser ikke invitasjonskoden på /konto', async () => {
    renderRoute('/konto', { group: viewer })

    await screen.findByRole('heading', { level: 1, name: 'Konto' })
    expect(screen.queryByText('ABCD-2345')).not.toBeInTheDocument()
  })
})

describe('XSS: kassenavn er brukerstyrt og vises bare som tekst', () => {
  const evil = '<img src=x onerror=alert(1)>'
  const evilGroups: MemberGroup[] = [
    { ...testGroup, name: evil },
    { id: 'kasse-2', name: `${evil} 2`, invite_code: 'WXYZ6789', role: 'viewer' },
  ]

  it('i toppen, på /konto, i kassevelgeren og i invitasjonen', async () => {
    const { container } = renderRoute('/konto', {
      group: makeGroupState({ activeGroup: evilGroups[0], groups: evilGroups }),
    })

    await screen.findByRole('heading', { level: 1, name: 'Konto' })
    // Toppen viser navnet som tekst
    expect(screen.getByText(evil)).toBeInTheDocument()
    // Kassevelgeren
    const select = screen.getByRole('combobox')
    expect(within(select).getByRole('option', { name: `${evil} 2 (leser)` })).toBeInTheDocument()
    // Invitasjonen og tilgangsmeldingen
    expect(screen.getByRole('heading', { name: `Inviter til «${evil}»` })).toBeInTheDocument()
    // Ingen <img> ble laget av navnet
    expect(container.querySelector('img')).toBeNull()
  })

  it('i hilsenen og på saldokortet på /oversikt', async () => {
    const { container } = renderRoute('/oversikt', {
      group: makeGroupState({ activeGroup: evilGroups[0], groups: evilGroups }),
    })

    expect(await screen.findByText(dashboardContent.greeting(evil))).toBeInTheDocument()
    const balance = await screen.findByRole('region', { name: dashboardText.balance.heading })
    expect(within(balance).getByText(evil)).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })
})

describe('generelle tekster', () => {
  it('oversikten hilser med kassenavnet og viser det på saldokortet', async () => {
    renderRoute('/oversikt')

    expect(await screen.findByText(dashboardContent.greeting(testGroup.name))).toBeInTheDocument()
    const balance = await screen.findByRole('region', { name: dashboardText.balance.heading })
    expect(within(balance).getByText(testGroup.name)).toBeInTheDocument()
  })

  it('404-siden lenker tilbake til forsiden', () => {
    renderRoute('/finnes-ikke', { auth: signedOut() })

    expect(screen.getByRole('link', { name: notFoundContent.backLink })).toHaveAttribute('href', '/')
  })
})
