import type { GroupRole } from '../../types/models'

/** /konto */
export const accountContent = {
  title: 'Konto',
  switcherHeading: 'Kasser',
  switcherLabel: 'Kassen som vises',
  inviteHeading: (name: string) => `Inviter til «${name}»`,
  inviteBody:
    'Alle med lenken eller koden kan bli med som lesere: de ser tallene, men kan ikke registrere. De må logge inn med Google.',
  codeLabel: 'Kode',
  linkLabel: 'Lenke',
  copyLink: 'Kopier lenken',
  copied: 'Lenken er kopiert.',
  copyFailed: 'Klarte ikke å kopiere. Merk lenken og kopier den selv.',
  otherGroup: 'Opprett eller bli med i en annen kasse',
} as const

/** Rollenavn i UI-et. */
export const roleLabels: Record<GroupRole, string> = {
  owner: 'eier',
  editor: 'kan registrere',
  viewer: 'leser',
}
