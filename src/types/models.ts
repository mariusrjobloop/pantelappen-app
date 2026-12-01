import type { Enums, Tables, TablesInsert, TablesUpdate } from './database'

/** Én registrert pantelapp. Beløp i øre (15000 = 150 kr). */
export type PantEntry = Tables<'pant_entries'>
export type PantEntryInsert = TablesInsert<'pant_entries'>
export type PantEntryUpdate = TablesUpdate<'pant_entries'>

/** Én utgift betalt med pantepenger. Beløp i øre. */
export type Expense = Tables<'expenses'>
export type ExpenseInsert = TablesInsert<'expenses'>
export type ExpenseUpdate = TablesUpdate<'expenses'>

/** Det et skjema fyller ut. Kassen (group_id) legges til av hooken. */
export type PantEntryDraft = Omit<PantEntryInsert, 'group_id'>
export type ExpenseDraft = Omit<ExpenseInsert, 'group_id'>

/** En kasse (i UI-et: «kasse»). */
export type Group = Tables<'groups'>

/** owner = eier, editor = kan registrere, viewer = kan bare se. */
export type GroupRole = Enums<'group_role'>

/** En kasse brukeren er med i, med brukerens rolle. */
export type MemberGroup = Pick<Group, 'id' | 'name' | 'invite_code'> & { role: GroupRole }

/**
 * Feltene appen får endre på en eksisterende rad. Samme felt som de kolonnevise
 * rettighetene i databasen (steg 7): aldri id, group_id eller created_at.
 */
export type PantEntryChanges = Pick<PantEntryUpdate, 'amount_ore' | 'pant_date' | 'note' | 'deleted_at'>
export type ExpenseChanges = Pick<ExpenseUpdate, 'amount_ore' | 'spent_date' | 'description' | 'deleted_at'>
