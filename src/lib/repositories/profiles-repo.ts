import 'server-only'
import type { SupabaseClient, PostgrestError } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/supabase/types'

export interface ProfilesRepo {
  findById(profileId: string): Promise<Profile | null>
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
  /**
   * Busca por email; si no existe, crea un perfil "en la sombra" (sin
   * clerk_user_id todavia). Usado por dos flujos que otorgan acceso conociendo
   * solo un email, nunca un clerk_user_id: grantAccessAction (admin) y el
   * webhook de MercadoPago — ver ensureProfile() para el flujo inverso
   * (reconciliar por clerk_user_id cuando la alumna ya inicio sesion).
   */
  findOrCreateByEmail(email: string): Promise<Profile>
}

const UNIQUE_VIOLATION = '23505'

function isUniqueViolation(error: PostgrestError): boolean {
  return error.code === UNIQUE_VIOLATION
}

export function createProfilesRepo(
  supabase: SupabaseClient = getSupabaseServerClient()
): ProfilesRepo {
  async function findByEmail(email: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('email', email)
      .maybeSingle()
    if (error) throw error
    return data as Profile | null
  }

  async function insertProfile(input: {
    clerkUserId: string | null
    email: string
    fullName: string | null
  }): Promise<Profile | { conflict: true }> {
    const { data, error } = await supabase
      .from('profiles')
      .insert({ clerk_user_id: input.clerkUserId, email: input.email, full_name: input.fullName })
      .select()
      .single()
    if (error) {
      if (isUniqueViolation(error)) return { conflict: true }
      throw error
    }
    return data as Profile
  }

  return {
    async findById(profileId) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', profileId)
        .maybeSingle()
      if (error) throw error
      return data as Profile | null
    },

    async findByClerkUserId(clerkUserId) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('clerk_user_id', clerkUserId)
        .maybeSingle()
      if (error) throw error
      return data as Profile | null
    },

    findByEmail,
    insertProfile,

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

    async findOrCreateByEmail(email) {
      const existing = await findByEmail(email)
      if (existing) return existing

      const inserted = await insertProfile({ clerkUserId: null, email, fullName: null })
      if ('conflict' in inserted) {
        // Otro request gano la carrera de insertar este mismo email primero.
        const reFetched = await findByEmail(email)
        if (!reFetched) {
          throw new Error(`findOrCreateByEmail: conflicto de unicidad sin perfil resultante para email=${email}`)
        }
        return reFetched
      }
      return inserted
    },
  }
}
