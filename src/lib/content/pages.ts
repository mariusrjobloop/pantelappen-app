export const dashboardContent = {
  /** Kassenavnet er brukerstyrt, men vises bare som tekst (React escaper det). */
  greeting: (groupName: string) => `Hei, ${groupName}!`,
  title: 'Oversikt',
  intro: 'Slik står det til med pantepengene.',
} as const

export const loginContent = {
  title: 'Logg inn',
  intro: 'Kassene er private. Logg inn for å se dem du er med i, eller for å opprette en ny.',
} as const

export const notFoundContent = {
  title: 'Fant ikke siden',
  intro: 'Siden du lette etter finnes ikke.',
  /** Forsiden sender innloggede videre til oversikten. */
  backLink: 'Tilbake til forsiden',
} as const
