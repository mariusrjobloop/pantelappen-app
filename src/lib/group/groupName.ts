import { groupFormText as t } from '../content/onboarding'

/** Samme grense som CHECK-regelen på groups.name i databasen. */
export const MAX_GROUP_NAME_LENGTH = 60

/**
 * Sjekker et kassenavn før det sendes til databasen (som sjekker på nytt).
 * Mellomrom foran og bak fjernes. Lengden telles i tegn slik Postgres gjør det
 * (char_length), så en emoji teller som ett tegn.
 */
export function validateGroupName(input: string): { name: string } | { error: string } {
  const name = input.trim()
  if (name === '') return { error: t.nameRequired }
  if ([...name].length > MAX_GROUP_NAME_LENGTH) return { error: t.nameTooLong(MAX_GROUP_NAME_LENGTH) }
  return { name }
}
