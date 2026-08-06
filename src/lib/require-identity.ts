import 'server-only'
import { auth, currentUser } from '@clerk/nextjs/server'
import type { ClerkIdentity } from '@/lib/ensure-profile'
import { resolveVerifiedEmail } from '@/lib/clerk-identity'

/**
 * Auth check "resource-based": Clerk deprecó proteger rutas en el
 * middleware/proxy a favor de verificar en el layout/page mas cercano al
 * dato (ver src/proxy.ts). Se usa desde app/dashboard, app/curso y app/admin.
 * Si no hay sesion, redirige a sign-in (redirectToSignIn() lanza el
 * redirect de Next internamente).
 */
export async function requireIdentity(): Promise<ClerkIdentity> {
  const { isAuthenticated, userId, redirectToSignIn } = await auth()
  if (!isAuthenticated || !userId) {
    redirectToSignIn()
    throw new Error('unreachable: redirectToSignIn() deberia haber redirigido')
  }

  const user = await currentUser()
  const email = resolveVerifiedEmail(user)
  if (!email) {
    throw new Error('El usuario autenticado no tiene un email verificado en Clerk.')
  }

  return { clerkUserId: userId, email, fullName: user?.fullName ?? null }
}
