import 'server-only'
import type { SupabaseClient, PostgrestError } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/supabase/types'

export interface ProfilesRepo {
  findByClerkUserId(clerkUserId: string): Promise<Profile | null>
  findByEmail(email: string): Promise<Profile | null>
  insertProfile(input: {
    clerkUserId: string | null
    email: string
    fullName: string | null
  }): Promise<Profile | { conflict: true }>
  updateProfile(
    id: string,
    changes: Partial<Pick<Profile, 'clerk_user_id' | 'email' | 'full_name'>>
  ): Promise<Profile | { conflict: true }>
}

const UNIQUE_VIOLATION = '23505'

function isUniqueViolation(error: PostgrestError): boolean {
  return error.code === UNIQUE_VIOLATION
}

export function createProfilesRepo(
  supabase: SupabaseClient = getSupabaseServerClient()
): ProfilesRepo {
  return {
    async findByClerkUserId(clerkUserId) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('clerk_user_id', clerkUserId)
        .maybeSingle()
      if (error) throw error
      return data as Profile | null
    },

    async findByEmail(email) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('email', email)
        .maybeSingle()
      if (error) throw error
      return data as Profile | null
    },

    async insertProfile({ clerkUserId, email, fullName }) {
      const { data, error } = await supabase
        .from('profiles')
        .insert({ clerk_user_id: clerkUserId, email, full_name: fullName })
        .select()
        .single()
      if (error) {
        if (isUniqueViolation(error)) return { conflict: true }
        throw error
      }
      return data as Profile
    },

    async updateProfile(id, changes) {
      const { data, error } = await supabase
        .from('profiles')
        .update(changes)
        .eq('id', id)
        .select()
        .single()
      if (error) {
        if (isUniqueViolation(error)) return { conflict: true }
        throw error
      }
      return data as Profile
    },
  }
}
