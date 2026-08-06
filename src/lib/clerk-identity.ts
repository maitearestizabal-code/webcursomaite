import 'server-only'
import type { User } from '@clerk/nextjs/server'

/**
 * Resuelve el email de un usuario de Clerk que este realmente VERIFICADO
 * (correccion post-revision, spec seccion 5.1). admin-auth.ts y
 * require-identity.ts usaban `primaryEmailAddress ?? emailAddresses[0]` sin
 * chequear `verification.status` — Clerk documenta explicitamente que
 * `emailAddresses` puede contener direcciones sin verificar, y que codigo
 * de seguridad debe filtrar por eso. Sin este check, alguien que agregue
 * ADMIN_EMAIL como una direccion secundaria sin verificar (via el Account
 * Portal alojado de Clerk, fuera del control de esta app) podria pasar
 * matchesAdminEmail() sin haber demostrado ser dueño de esa casilla.
 *
 * Prioriza primaryEmailAddress si esta verificada; si no, busca la primera
 * verificada en emailAddresses. Devuelve undefined si ninguna lo esta —
 * mismo "fallar cerrado" que el resto de la autenticacion del proyecto.
 */
export function resolveVerifiedEmail(user: User | null | undefined): string | undefined {
  if (!user) return undefined

  const primary = user.primaryEmailAddress
  if (primary && primary.verification?.status === 'verified') {
    return primary.emailAddress
  }

  const verified = user.emailAddresses.find((entry) => entry.verification?.status === 'verified')
  return verified?.emailAddress
}
