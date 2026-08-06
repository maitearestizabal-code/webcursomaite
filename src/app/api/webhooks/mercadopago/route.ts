import 'server-only'
import { NextResponse } from 'next/server'
import {
  verifyMercadoPagoWebhookSignature,
  InvalidWebhookSignatureError,
  fetchPreapprovalById,
  fetchPaymentById,
  decodeExternalReference,
} from '@/lib/mercadopago'
import { createProfilesRepo } from '@/lib/repositories/profiles-repo'
import { createPlansRepo } from '@/lib/repositories/plans-repo'
import { createSubscriptionsRepo } from '@/lib/repositories/subscriptions-repo'
import { createEnrollmentsRepo } from '@/lib/repositories/enrollments-repo'
import type { SubscriptionStatus } from '@/lib/supabase/types'

const VALID_SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = [
  'pending',
  'authorized',
  'paused',
  'cancelled',
]

function asSubscriptionStatus(value: string): SubscriptionStatus | null {
  return (VALID_SUBSCRIPTION_STATUSES as readonly string[]).includes(value)
    ? (value as SubscriptionStatus)
    : null
}

/**
 * Webhook de MercadoPago (spec, seccion 4.5). Unico entry point que escribe
 * en subscriptions y que otorga/revoca acceso via enrollments para planes
 * pagados online — el checkout (lib/checkout-actions.ts) solo REDIRIGE a
 * MercadoPago, nunca otorga acceso por si mismo. Eso evita que alguien
 * "otorgue acceso" solo con llegar al paso de redireccion sin pagar de verdad.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const url = new URL(request.url)
  const dataId = url.searchParams.get('data.id') ?? url.searchParams.get('id')
  const type = url.searchParams.get('type')

  try {
    verifyMercadoPagoWebhookSignature({
      xSignature: request.headers.get('x-signature'),
      xRequestId: request.headers.get('x-request-id'),
      dataId,
    })
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) {
      console.error('[webhook] mercadopago: firma invalida', {
        reason: error.reason,
        requestId: error.requestId,
      })
      return NextResponse.json({ error: 'firma invalida' }, { status: 401 })
    }
    throw error
  }

  if (!dataId) {
    // Notificacion sin data.id (ej. ping de prueba desde el dashboard) — nada que procesar.
    return NextResponse.json({ received: true })
  }

  try {
    if (type === 'subscription_preapproval') {
      await handlePreapprovalNotification(dataId)
    } else if (type === 'payment') {
      await handlePaymentNotification(dataId)
    }
    // Otros tipos de evento (ej. "test") se reconocen sin procesar.
  } catch (error) {
    // MercadoPago reintenta automaticamente si respondemos error — correcto
    // para un fallo transitorio de Supabase o de su propia API.
    console.error('[webhook] mercadopago: fallo procesando notificacion', { type, dataId, error })
    return NextResponse.json({ error: 'error interno' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}

async function handlePreapprovalNotification(preapprovalId: string): Promise<void> {
  const details = await fetchPreapprovalById(preapprovalId)
  const status = details.status ? asSubscriptionStatus(details.status) : null
  const decoded = decodeExternalReference(details.externalReference)
  if (!decoded || !status) {
    console.error('[webhook] mercadopago: preapproval sin datos suficientes', { preapprovalId, details })
    return
  }

  const plan = await createPlansRepo().findById(decoded.planId)
  if (!plan) {
    console.error('[webhook] mercadopago: plan no encontrado', { planId: decoded.planId })
    return
  }

  // Identidad SIEMPRE por profileId (spec, seccion 4.5 — correccion post-
  // revision): nunca por payer_email. Ese campo es editable por quien paga
  // en el checkout de MercadoPago y no tiene ningun vinculo verificado con la
  // sesion que inicio la compra — resolver por el ID que la propia sesion
  // codifico en external_reference cierra ese hueco. payer_email se guarda
  // solo como dato informativo, nunca como clave de acceso.
  const profile = await createProfilesRepo().findById(decoded.profileId)
  if (!profile) {
    console.error('[webhook] mercadopago: perfil no encontrado', { profileId: decoded.profileId })
    return
  }

  await createSubscriptionsRepo().upsertFromMercadoPago({
    mercadopagoPreapprovalId: details.mercadopagoId,
    profileId: profile.id,
    planId: plan.id,
    status,
    payerEmail: details.payerEmail,
    currentPeriodEnd: details.nextPaymentDate,
  })

  const enrollmentsRepo = createEnrollmentsRepo()
  if (status === 'authorized') {
    // 'authorized' es el estado de una suscripcion vigente cobrando con
    // normalidad (MercadoPago no tiene un "active" separado) — otorga acceso
    // sin fecha de vencimiento: el acceso se corta cuando el estado cambie,
    // no por calendario.
    await enrollmentsRepo.grantAccess({
      profileId: profile.id,
      courseId: plan.course_id,
      accessExpiresAt: null,
      grantedBy: 'mercadopago',
      source: 'mercadopago',
    })
  } else if (status === 'cancelled' || status === 'paused') {
    // Correccion post-revision: un mismo curso puede tener varios planes
    // (ej. mensual + anual). Si el perfil tiene OTRA suscripcion 'authorized'
    // para un plan distinto del mismo curso, no se revoca el acceso — sigue
    // pagando ese otro plan.
    const otherPlansForCourse = await createPlansRepo().listByCourseId(plan.course_id)
    const otherPlanIds = otherPlansForCourse.map((p) => p.id)
    const hasOtherActive = await createSubscriptionsRepo().hasOtherAuthorizedForPlans(
      profile.id,
      otherPlanIds,
      details.mercadopagoId
    )
    if (!hasOtherActive) {
      await enrollmentsRepo.setStatusForProfileAndCourse(profile.id, plan.course_id, 'revoked')
    }
  }
}

async function handlePaymentNotification(paymentId: string): Promise<void> {
  const details = await fetchPaymentById(paymentId)
  const decoded = decodeExternalReference(details.externalReference)
  if (!decoded) {
    console.error('[webhook] mercadopago: payment sin datos suficientes', { paymentId, details })
    return
  }
  // Solo un pago aprobado otorga acceso — 'pending'/'rejected'/'cancelled' no.
  if (details.status !== 'approved') return

  const plan = await createPlansRepo().findById(decoded.planId)
  if (!plan) {
    console.error('[webhook] mercadopago: plan no encontrado', { planId: decoded.planId })
    return
  }

  // Ver comentario equivalente en handlePreapprovalNotification: identidad
  // siempre por profileId, nunca por payer_email.
  const profile = await createProfilesRepo().findById(decoded.profileId)
  if (!profile) {
    console.error('[webhook] mercadopago: perfil no encontrado', { profileId: decoded.profileId })
    return
  }

  await createEnrollmentsRepo().grantAccess({
    profileId: profile.id,
    courseId: plan.course_id,
    accessExpiresAt: null,
    grantedBy: 'mercadopago',
    source: 'mercadopago',
  })
}
