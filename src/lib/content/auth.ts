export const authText = {
  formHeading: 'Bruk Google-kontoen din',
  google: 'Logg inn med Google',
  googlePending: 'Sender deg til Google …',
  googleStartError: 'Klarte ikke å starte innloggingen med Google. Sjekk nettforbindelsen og prøv igjen.',
  /** Fast tekst: feilmeldingen i adressen vises ikke, siden hvem som helst kan lage en lenke med egen tekst. */
  googleCallbackError: 'Innloggingen med Google ble avbrutt eller feilet. Prøv igjen.',
  signIn: 'Logg inn',
  signOut: 'Logg ut',
  errorTitle: 'Innloggingen feilet',
  recheck: 'Sjekk tilgang på nytt',
  accessCheckFailed: 'Klarte ikke å hente kassene dine fra databasen.',
  userIdLabel: 'Bruker-ID (til eieren av kassen)',
  checking: 'Sjekker innlogging …',
  loadingGroups: 'Henter kassene dine …',
  signedInAs: (email: string) => `Du er logget inn som ${email}.`,
  canWrite: (groupName: string) => `Du har skrivetilgang i «${groupName}» og kan registrere pant og utgifter.`,
  readOnly: (groupName: string) =>
    `Du kan se «${groupName}», men ikke registrere. Be eieren av kassen om skrivetilgang.`,
  goToRegister: 'Gå til registrering',
} as const
