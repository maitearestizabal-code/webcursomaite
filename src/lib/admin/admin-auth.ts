import 'server-only'
import { currentUser } from '@clerk/nextjs/server'
import { resolveVerifiedEmail } from '@/lib/clerk-identity'

export interface AdminIdentity {
  email: string | undefined
  adminEmail: string | undefined
}

/**
 * Regla pura de comparacion, separada de la llamada a Clerk para poder
 * testearla sin mockear el SDK. Falla cerrado: sin ADMIN_EMAIL configurado,
 * o sin email de usuario, nadie es admin.
 */
export function matchesAdminEmail({ email, adminEmail }: AdminIdentity): boolean {
  if (!email || !adminEmail) return false
  return email.trim().toLowerCase() === adminEmail.trim().toLowerCase()
}

export async function isCurrentUserAdmin(): Promise<boolean> {
  const user = await currentUser()
  const email = resolveVerifiedEmail(user)
  return matchesAdminEmail({ email, adminEmail: process.env.ADMIN_EMAIL })
}

/**
 * Server Actions deben re-verificar el admin por si mismas (no alcanza con
 * el gate de app/admin/layout.tsx): un check a nivel de pagina no protege
 * a las Server Actions, que son un entry point independiente.
 * Ver node_modules/next/dist/docs/01-app/02-guides/authentication.md,
 * seccion "A page-level authentication check does not extend to the Server
 * Actions defined within it."
 */
export async function assertCurrentUserIsAdmin(): Promise<void> {
  if (!(await isCurrentUserAdmin())) {
    throw new Error('No autorizado: se requiere una sesion de administrador.')
  }
}
