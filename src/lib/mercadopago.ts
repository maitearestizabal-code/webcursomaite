import 'server-only'
import {
  MercadoPagoConfig,
  Preference,
  PreApproval,
  Payment,
  WebhookSignatureValidator,
  InvalidWebhookSignatureError,
} from 'mercadopago'
import type { Plan } from '@/lib/supabase/types'

/**
 * Gate de configuracion (spec, seccion 4.4): sin MERCADOPAGO_ACCESS_TOKEN,
 * /planes muestra "Próximamente" en vez de un boton de suscripcion roto —
 * mismo principio que el resto del proyecto (fallar visible, no silencioso).
 */
export function isMercadoPagoConfigured(): boolean {
  return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN)
}

let client: MercadoPagoConfig | undefined

function getClient(): MercadoPagoConfig {
  if (client) return client
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN
  if (!accessToken) {
    throw new Error('Falta MERCADOPAGO_ACCESS_TOKEN. Revisa isMercadoPagoConfigured() antes de llamar esto.')
  }
  client = new MercadoPagoConfig({ accessToken, options: { timeout: 8000 } })
  return client
}

export interface AutoRecurringSchedule {
  frequency: number
  frequencyType: 'months'
}

/**
 * Traduce billing_interval del plan al formato que espera la API de
 * PreApproval. MercadoPago solo soporta frequency_type 'days' | 'months' —
 * no existe 'years', por eso 'yearly' se modela como 12 meses. Funcion pura
 * para poder testearla sin llamar a la API real.
 */
export function resolveAutoRecurringSchedule(plan: Pick<Plan, 'billing_interval' | 'interval_months'>): AutoRecurringSchedule {
  switch (plan.billing_interval) {
    case 'monthly':
      return { frequency: 1, frequencyType: 'months' }
    case 'yearly':
      return { frequency: 12, frequencyType: 'months' }
    case 'custom':
      if (!plan.interval_months || plan.interval_months <= 0) {
        throw new Error('Un plan "custom" necesita interval_months > 0.')
      }
      return { frequency: plan.interval_months, frequencyType: 'months' }
    case 'one_time':
      throw new Error('resolveAutoRecurringSchedule no aplica a planes one_time (usan Preference, no PreApproval).')
  }
}

const EXTERNAL_REFERENCE_SEPARATOR = '|'

/**
 * external_reference lleva plan.id Y profile.id (spec, seccion 4.5 —
 * correccion post-revision). Solo con plan.id, el webhook no tenia ningun
 * vinculo verificado con la sesion que inicio el checkout y resolvia el
 * perfil que recibe el acceso contra el email que el pagador escribio en
 * MercadoPago (`payer_email`) — un campo editable en el checkout de invitado,
 * no una identidad verificada. Alguien podia pagar y, sin querer o a
 * proposito, otorgar el acceso a un perfil "fantasma" distinto del que inicio
 * sesion. Ahora el webhook resuelve el perfil por ID (findById), nunca por
 * email — payer_email solo se guarda como dato informativo en subscriptions.
 */
export function encodeExternalReference(planId: string, profileId: string): string {
  return `${planId}${EXTERNAL_REFERENCE_SEPARATOR}${profileId}`
}

export interface DecodedExternalReference {
  planId: string
  profileId: string
}

export function decodeExternalReference(raw: string | null): DecodedExternalReference | null {
  if (!raw) return null
  const [planId, profileId] = raw.split(EXTERNAL_REFERENCE_SEPARATOR)
  if (!planId || !profileId) return null
  return { planId, profileId }
}

export interface CreateCheckoutInput {
  plan: Plan
  profileId: string
  payerEmail: string
  backUrl: string
}

export interface CheckoutResult {
  /** URL a la que se redirige a la alumna para pagar/autorizar. */
  initPoint: string
  /** ID de la preferencia (pago unico) o de la suscripcion (recurrente) en MercadoPago. */
  mercadopagoId: string
  kind: 'preference' | 'preapproval'
}

/**
 * Crea el checkout correspondiente segun el tipo de plan (spec, seccion 4.3):
 * pago unico -> Preference (Checkout Pro); recurrente -> PreApproval
 * (suscripcion). external_reference lleva el plan.id para que el webhook
 * pueda resolver que plan corresponde a cada notificacion.
 */
export async function createCheckoutForPlan({
  plan,
  profileId,
  payerEmail,
  backUrl,
}: CreateCheckoutInput): Promise<CheckoutResult> {
  const config = getClient()
  const externalReference = encodeExternalReference(plan.id, profileId)

  if (plan.billing_interval === 'one_time') {
    const preference = new Preference(config)
    const result = await preference.create({
      body: {
        items: [
          {
            id: plan.id,
            title: plan.name,
            quantity: 1,
            unit_price: plan.price_amount,
            currency_id: plan.currency,
          },
        ],
        payer: { email: payerEmail },
        back_urls: { success: backUrl, pending: backUrl, failure: backUrl },
        external_reference: externalReference,
      },
    })
    if (!result.id || !result.init_point) {
      throw new Error('MercadoPago no devolvio id/init_point para la preferencia.')
    }
    return { initPoint: result.init_point, mercadopagoId: result.id, kind: 'preference' }
  }

  const schedule = resolveAutoRecurringSchedule(plan)
  const preApproval = new PreApproval(config)
  const result = await preApproval.create({
    body: {
      reason: plan.name,
      external_reference: externalReference,
      payer_email: payerEmail,
      back_url: backUrl,
      auto_recurring: {
        frequency: schedule.frequency,
        frequency_type: schedule.frequencyType,
        transaction_amount: plan.price_amount,
        currency_id: plan.currency,
      },
    },
  })
  if (!result.id || !result.init_point) {
    throw new Error('MercadoPago no devolvio id/init_point para la suscripcion.')
  }
  return { initPoint: result.init_point, mercadopagoId: result.id, kind: 'preapproval' }
}

export interface PreapprovalDetails {
  mercadopagoId: string
  externalReference: string | null
  status: string | null
  payerEmail: string | null
  nextPaymentDate: string | null
}

/** Usado por el webhook (spec, seccion 4.5) para resolver el detalle completo de un evento subscription_preapproval. */
export async function fetchPreapprovalById(preapprovalId: string): Promise<PreapprovalDetails> {
  const preApproval = new PreApproval(getClient())
  const result = await preApproval.get({ id: preapprovalId })
  return {
    mercadopagoId: result.id ?? preapprovalId,
    externalReference: result.external_reference ?? null,
    status: result.status ?? null,
    payerEmail: result.payer_email ?? null,
    nextPaymentDate: result.next_payment_date ?? null,
  }
}

export interface PaymentDetails {
  mercadopagoId: string
  externalReference: string | null
  status: string | null
  payerEmail: string | null
}

/** Usado por el webhook para resolver el detalle completo de un evento payment (planes one_time). */
export async function fetchPaymentById(paymentId: string): Promise<PaymentDetails> {
  const payment = new Payment(getClient())
  const result = await payment.get({ id: paymentId })
  return {
    mercadopagoId: String(result.id ?? paymentId),
    externalReference: result.external_reference ?? null,
    status: result.status ?? null,
    payerEmail: result.payer?.email ?? null,
  }
}

export interface VerifyWebhookInput {
  xSignature: string | null
  xRequestId: string | null
  dataId: string | null
}

/**
 * Verifica la firma de una notificacion webhook (spec, seccion 4.5). Lanza
 * InvalidWebhookSignatureError si no coincide — el route handler la captura
 * y responde 401 sin procesar el body.
 */
export function verifyMercadoPagoWebhookSignature({
  xSignature,
  xRequestId,
  dataId,
}: VerifyWebhookInput): void {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET
  if (!secret) {
    throw new Error('Falta MERCADOPAGO_WEBHOOK_SECRET.')
  }
  WebhookSignatureValidator.validate({
    xSignature,
    xRequestId,
    dataId,
    secret,
    toleranceSeconds: 300,
  })
}

export { InvalidWebhookSignatureError }
