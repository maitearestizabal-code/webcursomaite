'use server'

import { z } from 'zod'
import { requireIdentity } from '@/lib/require-identity'
import { ensureProfile } from '@/lib/ensure-profile'
import { createPlansRepo } from '@/lib/repositories/plans-repo'
import { createCheckoutForPlan, isMercadoPagoConfigured } from '@/lib/mercadopago'

export type StartCheckoutResult =
  | { ok: true; redirectUrl: string }
  | { ok: false; message: string }

const StartCheckoutSchema = z.object({
  planId: z.string().uuid({ error: 'Plan inválido.' }),
})

/**
 * Punto de entrada publico desde /planes (spec, seccion 4.3). requireIdentity()
 * exige sesion de Clerk — sin login no hay a que profile atar la suscripcion.
 * No valida admin: cualquier alumna logueada puede contratar un plan activo.
 */
export async function startCheckoutAction(planId: string): Promise<StartCheckoutResult> {
  const parsed = StartCheckoutSchema.safeParse({ planId })
  if (!parsed.success) {
    return { ok: false, message: 'Plan inválido.' }
  }

  if (!isMercadoPagoConfigured()) {
    return { ok: false, message: 'Los pagos en línea todavía no están habilitados.' }
  }

  const identity = await requireIdentity()
  const profile = await ensureProfile(identity)

  const plan = await createPlansRepo().findById(parsed.data.planId)
  if (!plan || !plan.is_active) {
    return { ok: false, message: 'Este plan ya no está disponible.' }
  }

  try {
    const backUrl = `${resolveSiteUrl()}/dashboard`
    const checkout = await createCheckoutForPlan({
      plan,
      profileId: profile.id,
      payerEmail: profile.email,
      backUrl,
    })
    return { ok: true, redirectUrl: checkout.initPoint }
  } catch (error) {
    console.error('[checkout] startCheckoutAction fallo', { planId, profileId: profile.id, error })
    return { ok: false, message: 'No se pudo iniciar el pago. Intenta de nuevo.' }
  }
}

function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL
  if (configured) return configured.replace(/\/$/, '')
  // Fallback razonable para desarrollo local; en produccion siempre deberia
  // estar NEXT_PUBLIC_SITE_URL configurada explicitamente.
  return 'http://localhost:3000'
}
