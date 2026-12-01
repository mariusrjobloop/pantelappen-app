// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAuthState, makeGroupState } from '../test/contexts'
import { fakeSupabase } from '../test/fakeSupabase'
import { renderRoute } from '../test/renderRoute'
import { authText } from '../lib/content/auth'
import { groupFormText, joinContent, onboardingContent } from '../lib/content/onboarding'

vi.mock('../lib/supabase', async () => (await import('../test/fakeSupabase')).supabaseModuleMock)

beforeEach(() => fakeSupabase.reset())

/** Testbrukeren er med i «7B» (kode ABCD2345). QRST6789 er en annen kasse. */
const OTHER_CODE = 'QRST6789'

const rpcCalls = () => fakeSupabase.argsOf('rpc')

describe('/bli-med/:code', () => {
  it('ugyldig kode gir feilmelding og sendes aldri til databasen', () => {
    const invalid = ["' or '1'='1", 'ABCD0000', 'ABCD234', '<script>', 'ABCD2345%2C1']
    for (const code of invalid) {
      for (const auth of [makeAuthState('bruker-1'), makeAuthState(null)]) {
        const { unmount } = renderRoute(`/bli-med/${encodeURIComponent(code)}`, { auth })
        expect(screen.getByRole('alert'), code).toHaveTextContent(joinContent.invalidTitle)
        expect(screen.queryByRole('button', { name: joinContent.confirm })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: authText.google })).not.toBeInTheDocument()
        unmount()
      }
    }
    expect(rpcCalls()).toEqual([])
  })

  it('utlogget: logger inn med Google og kommer tilbake til invitasjonen, uten å bli med ennå', () => {
    const signInWithGoogle = vi.fn(async () => ({ ok: true as const }))
    // Små bokstaver og bindestrek, slik folk skriver av koden
    renderRoute('/bli-med/qrst-6789', { auth: makeAuthState(null, { signInWithGoogle }) })

    fireEvent.click(screen.getByRole('button', { name: authText.google }))
    expect(signInWithGoogle).toHaveBeenCalledWith(`/bli-med/${OTHER_CODE}`)
    expect(rpcCalls()).toEqual([])
  })

  it('innlogget: å åpne lenken gjør ingenting før brukeren trykker «Bli med»', async () => {
    fakeSupabase.respondWith({ data: 'kasse-9', error: null })
    const setActiveGroupId = vi.fn()
    const { router } = renderRoute(`/bli-med/${OTHER_CODE}`, { group: makeGroupState({ setActiveGroupId }) })

    expect(screen.getByText('Du er invitert med koden QRST-6789.')).toBeInTheDocument()
    expect(rpcCalls()).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: joinContent.confirm }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/oversikt'))
    expect(rpcCalls()).toEqual([['join_group', { p_code: OTHER_CODE }]])
    expect(setActiveGroupId).toHaveBeenCalledWith('kasse-9')
  })

  it('ukjent kode: viser forklaring og blir på siden', async () => {
    fakeSupabase.respondWith({ data: null, error: { code: 'P0002', message: 'Ukjent invitasjonskode' } })
    const { router } = renderRoute(`/bli-med/${OTHER_CODE}`)

    fireEvent.click(screen.getByRole('button', { name: joinContent.confirm }))
    expect(await screen.findByText(groupFormText.unknownCode)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/bli-med/${OTHER_CODE}`)
  })

  it('allerede med: kaller ikke databasen, men tilbyr å åpne kassen', async () => {
    const setActiveGroupId = vi.fn()
    const { router } = renderRoute('/bli-med/ABCD2345', { group: makeGroupState({ setActiveGroupId }) })

    expect(screen.getByText(joinContent.alreadyMember('7B'))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: joinContent.goToGroup }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/oversikt'))
    expect(setActiveGroupId).toHaveBeenCalledWith('kasse-1')
    expect(rpcCalls()).toEqual([])
  })
})

describe('/kom-i-gang', () => {
  const text = onboardingContent

  it('tomt kassenavn stoppes før databasen', () => {
    renderRoute('/kom-i-gang')

    fireEvent.click(screen.getByRole('button', { name: text.create.submit }))
    expect(screen.getByText(groupFormText.nameRequired)).toBeInTheDocument()
    expect(screen.getByLabelText(text.create.nameLabel)).toHaveAttribute('aria-invalid', 'true')
    expect(rpcCalls()).toEqual([])
  })

  it('oppretter kassen med navnet uten mellomrom rundt, viser den og går til oversikten', async () => {
    fakeSupabase.respondWith({ data: 'kasse-ny', error: null })
    const setActiveGroupId = vi.fn()
    const { router } = renderRoute('/kom-i-gang', { group: makeGroupState({ setActiveGroupId }) })

    fireEvent.change(screen.getByLabelText(text.create.nameLabel), { target: { value: '  Fotball J12  ' } })
    fireEvent.click(screen.getByRole('button', { name: text.create.submit }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/oversikt'))
    expect(rpcCalls()).toEqual([['create_group', { p_name: 'Fotball J12' }]])
    expect(setActiveGroupId).toHaveBeenCalledWith('kasse-ny')
  })

  it('kode med injeksjon stoppes før databasen', () => {
    renderRoute('/kom-i-gang')

    fireEvent.change(screen.getByLabelText(text.join.codeLabel), { target: { value: "' or '1'='1" } })
    fireEvent.click(screen.getByRole('button', { name: text.join.submit }))
    expect(screen.getByText(groupFormText.codeInvalid)).toBeInTheDocument()
    expect(rpcCalls()).toEqual([])
  })

  it('blir med med en kode skrevet med små bokstaver og bindestrek', async () => {
    fakeSupabase.respondWith({ data: 'kasse-9', error: null })
    const { router } = renderRoute('/kom-i-gang')

    fireEvent.change(screen.getByLabelText(text.join.codeLabel), { target: { value: ' qrst-6789 ' } })
    fireEvent.click(screen.getByRole('button', { name: text.join.submit }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/oversikt'))
    expect(rpcCalls()).toEqual([['join_group', { p_code: OTHER_CODE }]])
  })

  it('kan logge ut (det finnes ingen Konto-side uten kasse)', async () => {
    const signOut = vi.fn(async () => {})
    const { router } = renderRoute('/kom-i-gang', {
      auth: makeAuthState('bruker-1', { signOut }),
      group: makeGroupState({ activeGroup: null }),
    })

    fireEvent.click(screen.getByRole('button', { name: authText.signOut }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(signOut).toHaveBeenCalled()
  })
})
