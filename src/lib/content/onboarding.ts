/** /kom-i-gang: opprett en kasse, eller bli med i en med kode. */
export const onboardingContent = {
  title: 'Kom i gang',
  intro: 'Opprett en ny kasse, eller bli med i en som finnes med koden du har fått.',
  create: {
    heading: 'Opprett en kasse',
    body: 'Du blir eier og kan invitere andre.',
    nameLabel: 'Navn på kassen',
    nameHint: 'For eksempel «7B», «Fotball J12» eller «Familien».',
    submit: 'Opprett kasse',
    pending: 'Oppretter …',
  },
  join: {
    heading: 'Bli med i en kasse',
    body: 'Du blir med som leser og kan se tallene.',
    codeLabel: 'Invitasjonskode',
    codeHint: '8 tegn, for eksempel ABCD-2345.',
    submit: 'Bli med',
    pending: 'Blir med …',
  },
  signedInAs: (email: string) => `Logget inn som ${email}.`,
  backToGroup: 'Tilbake til kassen',
} as const

/** /bli-med/:code: invitasjonslenken. */
export const joinContent = {
  title: 'Bli med i en kasse',
  invited: (code: string) => `Du er invitert med koden ${code}.`,
  roleNote: 'Du blir med som leser: du ser tallene, men kan ikke registrere.',
  signInHeading: 'Logg inn for å bli med',
  signInBody: 'Du trenger en Google-konto. Etter innloggingen kommer du tilbake hit.',
  confirmHeading: 'Vil du bli med i kassen?',
  confirm: 'Bli med',
  pending: 'Blir med …',
  invalidTitle: 'Invitasjonslenken er ikke gyldig',
  invalidBody: 'Koden i lenken har feil format. Be om en ny lenke, eller skriv inn koden selv.',
  enterCode: 'Skriv inn koden',
  alreadyMember: (name: string) => `Du er allerede med i «${name}».`,
  goToGroup: 'Gå til kassen',
} as const

/** Feil fra skjemaene og fra create_group / join_group. */
export const groupFormText = {
  nameRequired: 'Skriv inn et navn på kassen.',
  nameTooLong: (max: number) => `Navnet kan ha høyst ${max} tegn.`,
  codeInvalid: 'Koden må ha 8 tegn: bokstaver og tall, uten 0, O, 1 og I.',
  errorTitle: 'Det gikk ikke',
  notSignedIn: 'Du er ikke logget inn lenger. Last siden på nytt og logg inn igjen.',
  unknownCode: 'Fant ingen kasse med den koden. Sjekk at den er riktig, eller be om en ny lenke.',
  invalidName: 'Navnet må ha mellom 1 og 60 tegn.',
  generic: 'Noe gikk galt. Sjekk nettforbindelsen og prøv igjen.',
} as const
