import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppLayout } from './components/layout/AppLayout'
import { PublicLayout } from './components/layout/PublicLayout'
import { RequireAuth } from './components/layout/RequireAuth'
import { RequireGroup } from './components/layout/RequireGroup'
import { AccountPage } from './pages/AccountPage'
import { DashboardPage } from './pages/DashboardPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { HistoryPage } from './pages/HistoryPage'
import { JoinPage } from './pages/JoinPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { RegisterPage } from './pages/RegisterPage'

/**
 * Alle ruter. Eksportert så testene kan bruke dem med createMemoryRouter.
 *
 * Offentlig:                 /, /logg-inn, /bli-med/:code, alt ukjent
 * Innlogget:                 /kom-i-gang
 * Innlogget og med en kasse: /oversikt, /historikk, /utgifter, /registrer, /konto
 *
 * Vaktene styrer bare hva som vises. Det er RLS i databasen som beskytter dataene.
 */
export const routes: RouteObject[] = [
  {
    Component: PublicLayout,
    children: [
      { index: true, Component: LandingPage },
      { path: 'logg-inn', Component: LoginPage },
      { path: 'bli-med/:code', Component: JoinPage },
      { Component: RequireAuth, children: [{ path: 'kom-i-gang', Component: OnboardingPage }] },
      { path: '*', Component: NotFoundPage },
    ],
  },
  {
    Component: AppLayout,
    children: [
      {
        Component: RequireAuth,
        children: [
          {
            Component: RequireGroup,
            children: [
              { path: 'oversikt', Component: DashboardPage },
              { path: 'historikk', Component: HistoryPage },
              { path: 'utgifter', Component: ExpensesPage },
              { path: 'registrer', Component: RegisterPage },
              { path: 'konto', Component: AccountPage },
            ],
          },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
