/**
 * Databasetyper for Supabase, skrevet for hånd etter supabase/schema.sql og
 * supabase/migrations/. Formatet er det samme som `supabase gen types typescript`
 * lager, så filen kan erstattes av generert kode senere uten andre endringer.
 */

type Timestamps = {
  created_at: string
  updated_at: string
  deleted_at: string | null
}

type GroupRole = 'owner' | 'editor' | 'viewer'

export type Database = {
  public: {
    Tables: {
      pant_entries: {
        Row: {
          id: string
          /** Kan være null til migrering del B (steg 7). */
          group_id: string | null
          amount_ore: number
          pant_date: string
          note: string | null
        } & Timestamps
        Insert: {
          id?: string
          group_id?: string | null
          amount_ore: number
          pant_date?: string
          note?: string | null
        } & Partial<Timestamps>
        Update: {
          id?: string
          group_id?: string | null
          amount_ore?: number
          pant_date?: string
          note?: string | null
        } & Partial<Timestamps>
        Relationships: [
          {
            foreignKeyName: 'pant_entries_group_id_fkey'
            columns: ['group_id']
            isOneToOne: false
            referencedRelation: 'groups'
            referencedColumns: ['id']
          },
        ]
      }
      expenses: {
        Row: {
          id: string
          /** Kan være null til migrering del B (steg 7). */
          group_id: string | null
          amount_ore: number
          spent_date: string
          description: string
        } & Timestamps
        Insert: {
          id?: string
          group_id?: string | null
          amount_ore: number
          spent_date?: string
          description: string
        } & Partial<Timestamps>
        Update: {
          id?: string
          group_id?: string | null
          amount_ore?: number
          spent_date?: string
          description?: string
        } & Partial<Timestamps>
        Relationships: [
          {
            foreignKeyName: 'expenses_group_id_fkey'
            columns: ['group_id']
            isOneToOne: false
            referencedRelation: 'groups'
            referencedColumns: ['id']
          },
        ]
      }
      groups: {
        Row: {
          id: string
          name: string
          invite_code: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          invite_code?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          invite_code?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      group_members: {
        Row: {
          group_id: string
          user_id: string
          role: GroupRole
          created_at: string
        }
        Insert: {
          group_id: string
          user_id: string
          role?: GroupRole
          created_at?: string
        }
        Update: {
          group_id?: string
          user_id?: string
          role?: GroupRole
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'group_members_group_id_fkey'
            columns: ['group_id']
            isOneToOne: false
            referencedRelation: 'groups'
            referencedColumns: ['id']
          },
        ]
      }
      /** Fjernes i migrering del B (steg 7). */
      admins: {
        Row: { user_id: string; created_at: string }
        Insert: { user_id: string; created_at?: string }
        Update: { user_id?: string; created_at?: string }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      /** Fjernes i migrering del B (steg 7). */
      is_admin: { Args: never; Returns: boolean }
      create_group: { Args: { p_name: string }; Returns: string }
      join_group: { Args: { p_code: string }; Returns: string }
      get_group_members: {
        Args: { p_group_id: string }
        Returns: {
          user_id: string
          display_name: string | null
          role: GroupRole
          joined_at: string
        }[]
      }
      set_member_role: {
        Args: { p_group_id: string; p_user_id: string; p_role: GroupRole }
        Returns: undefined
      }
      remove_member: { Args: { p_group_id: string; p_user_id: string }; Returns: undefined }
      regenerate_invite_code: { Args: { p_group_id: string }; Returns: string }
      rename_group: { Args: { p_group_id: string; p_name: string }; Returns: undefined }
    }
    Enums: { group_role: GroupRole }
    CompositeTypes: { [_ in never]: never }
  }
}

type PublicSchema = Database['public']
type PublicTables = PublicSchema['Tables']

export type Tables<T extends keyof PublicTables> = PublicTables[T]['Row']
export type TablesInsert<T extends keyof PublicTables> = PublicTables[T]['Insert']
export type TablesUpdate<T extends keyof PublicTables> = PublicTables[T]['Update']
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T]
