import 'server-only'
import { createProfilesRepo, type ProfilesRepo } from '@/lib/repositories/profiles-repo'
import type { Profile } from '@/lib/supabase/types'

export interface ClerkIdentity {
  clerkUserId: string
  email: string
  fullName: string | null
}

/**
 * Reconcilia la identidad de Clerk con la tabla profiles (spec, seccion 2.3):
 * 1. Ya existe por clerk_user_id -> refresca email/nombre si cambiaron.
 * 2. Existe solo por email (perfil "en la sombra" creado por el admin) ->
 *    le adjunta el clerk_user_id.
 * 3. No existe ninguno -> lo crea.
 *
 * Las restricciones UNIQUE sobre clerk_user_id y email protegen contra
 * requests concurrentes; un conflicto en el paso 2 o 3 se resuelve
 * re-leyendo por clerk_user_id, que ya debe existir si otro request ganó la carrera.
 */
export async function ensureProfile(
  identity: ClerkIdentity,
  repo: ProfilesRepo = createProfilesRepo()
): Promise<Profile> {
  const { clerkUserId, email, fullName } = identity

  const byClerkId = await repo.findByClerkUserId(clerkUserId)
  if (byClerkId) {
    if (byClerkId.email !== email || byClerkId.full_name !== fullName) {
      const updated = await repo.updateProfile(byClerkId.id, {
        email,
        full_name: fullName,
      })
      if ('conflict' in updated) return refetchByClerkIdOrThrow(repo, clerkUserId)
      return updated
    }
    return byClerkId
  }

  const byEmail = await repo.findByEmail(email)
  if (byEmail) {
    const updated = await repo.updateProfile(byEmail.id, {
      clerk_user_id: clerkUserId,
      full_name: fullName ?? byEmail.full_name,
    })
    if ('conflict' in updated) return refetchByClerkIdOrThrow(repo, clerkUserId)
    return updated
  }

  const inserted = await repo.insertProfile({ clerkUserId, email, fullName })
  if ('conflict' in inserted) return refetchByClerkIdOrThrow(repo, clerkUserId)
  return inserted
}

async function refetchByClerkIdOrThrow(
  repo: ProfilesRepo,
  clerkUserId: string
): Promise<Profile> {
  const profile = await repo.findByClerkUserId(clerkUserId)
  if (!profile) {
    throw new Error(
      `ensureProfile: conflicto de unicidad sin perfil resultante para clerk_user_id=${clerkUserId}`
    )
  }
  return profile
}
