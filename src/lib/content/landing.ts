/** Forsiden for dem som ikke er logget inn. Ikonene velges i komponentene ut fra `id`. */
export const landingContent = {
  start: 'Kom i gang',
  login: 'Logg inn',

  hero: {
    eyebrow: 'For klassen, laget og familien',
    title: 'Hold styr på pantepengene',
    intro:
      'Pantebanken er en felles kasse for pantelappene. Registrer pant og utgifter, og la hele klassen se hvor mye dere har.',
    loginNote: 'Du logger inn med Google-kontoen din.',
  },

  /** Et oppdiktet eksempel på oversikten. Beløp i øre, som i resten av appen. */
  example: {
    caption: 'Eksempel: slik kan oversikten se ut',
    badge: 'Eksempel',
    groupName: '7B',
    heading: 'Saldo',
    balanceOre: 234_000,
    pantIn: 'Pant inn',
    pantInOre: 284_000,
    spent: 'Brukt',
    spentOre: 50_000,
    recentLabel: 'Siste bevegelser',
    recent: [
      { id: 'pant', kind: 'pant', text: 'Pantelapp', amountOre: 18_600 },
      { id: 'pizza', kind: 'expense', text: 'Pizza til klassefesten', amountOre: 50_000 },
    ],
  },

  howItWorks: {
    heading: 'Slik fungerer det',
    steps: [
      {
        id: 'create',
        title: 'Opprett en kasse',
        body: 'Logg inn med Google og gi kassen et navn, for eksempel «7B».',
      },
      {
        id: 'invite',
        title: 'Inviter klassen',
        body: 'Del invitasjonslenken. Elever og foresatte blir med og kan følge saldoen.',
      },
      {
        id: 'register',
        title: 'Registrer pantelappene',
        body: 'Skriv inn beløpet når dere har pantet, og legg inn utgiftene når pengene brukes.',
      },
    ],
  },

  forClass: {
    heading: 'Laget for klassen',
    intro: 'Pantepenger er felles penger. Da bør alle kunne se hva som kommer inn, og hva som går ut.',
    features: [
      {
        id: 'shared',
        title: 'Alle ser det samme',
        body: 'Saldo, pantelapper og utgifter er synlige for alle i kassen.',
      },
      {
        id: 'roles',
        title: 'Bare noen registrerer',
        body: 'De som blir med, kan lese. Bare de som har fått skrivetilgang, kan registrere.',
      },
      {
        id: 'private',
        title: 'Privat for dere',
        body: 'Bare de som er invitert og har logget inn, ser kassen.',
      },
      {
        id: 'reminder',
        title: 'Påminnelse om å pante',
        body: 'Oversikten viser hvor lenge det er siden sist, og sier fra når det er på tide igjen.',
      },
    ],
  },

  alsoFor: {
    heading: 'Passer også for',
    intro: 'Alle som samler pant til noe felles:',
    groups: [
      { id: 'sports', label: 'Idrettslaget' },
      { id: 'band', label: 'Korpset' },
      { id: 'scouts', label: 'Speidergruppa' },
      { id: 'friends', label: 'Vennegjengen' },
      { id: 'family', label: 'Familien' },
      { id: 'housing', label: 'Borettslaget' },
    ],
  },

  finalCta: {
    heading: 'Klar til å pante?',
    body: 'Opprett en kasse og inviter klassen.',
  },
} as const

export type LandingStepId = (typeof landingContent.howItWorks.steps)[number]['id']
export type LandingFeatureId = (typeof landingContent.forClass.features)[number]['id']
export type LandingGroupId = (typeof landingContent.alsoFor.groups)[number]['id']
