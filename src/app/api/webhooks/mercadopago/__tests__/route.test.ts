import { describe, expect, it, vi, beforeEach } from 'vitest'
import { InvalidWebhookSignatureError, SignatureFailureReason } from 'mercadopago'

const verifyMercadoPagoWebhookSignature = vi.fn()
const fetchPreapprovalById = vi.fn()
const fetchPaymentById = vi.fn()
const findProfileById = vi.fn()
const findPlanById = vi.fn()
const listByCourseId = vi.fn()
const upsertFromMercadoPago = vi.fn()
const hasOtherAuthorizedForPlans = vi.fn()
const grantAccess = vi.fn()
const setStatusForProfileAndCourse = vi.fn()

vi.mock('@/lib/mercadopago', async () => {
  const actual = await vi.importActual<typeof import('../../../../../lib/mercadopago')>('@/lib/mercadopago')
  return {
    verifyMercadoPagoWebhookSignature: (...args: unknown[]) => verifyMercadoPagoWebhookSignature(...args),
    InvalidWebhookSignatureError,
    fetchPreapprovalById: (...args: unknown[]) => fetchPreapprovalById(...args),
    fetchPaymentById: (...args: unknown[]) => fetchPaymentById(...args),
    // decodeExternalReference/encodeExternalReference son logica pura — se
    // usa la implementacion real en vez de mockearla, asi el test ejerce el
    // formato real de codificacion (spec, seccion 4.5).
    decodeExternalReference: actual.decodeExternalReference,
    encodeExternalReference: actual.encodeExternalReference,
  }
})
vi.mock('@/lib/repositories/profiles-repo', () => ({
  createProfilesRepo: () => ({ findById: findProfileById }),
}))
vi.mock('@/lib/repositories/plans-repo', () => ({
  createPlansRepo: () => ({ findById: findPlanById, listByCourseId }),
}))
vi.mock('@/lib/repositories/subscriptions-repo', () => ({
  createSubscriptionsRepo: () => ({ upsertFromMercadoPago, hasOtherAuthorizedForPlans }),
}))
vi.mock('@/lib/repositories/enrollments-repo', () => ({
  createEnrollmentsRepo: () => ({ grantAccess, setStatusForProfileAndCourse }),
}))

const { POST } = await import('../route')
const { encodeExternalReference } = await import('@/lib/mercadopago')

const PLAN = {
  id: 'plan-1',
  course_id: 'course-1',
  slug: 'mensual',
  name: 'Plan mensual',
  description: null,
  price_amount: 15000,
  currency: 'CLP',
  billing_interval: 'monthly' as const,
  interval_months: null,
  is_active: true,
  created_at: '',
  updated_at: '',
}

const OTHER_PLAN_SAME_COURSE = { ...PLAN, id: 'plan-anual', slug: 'anual', billing_interval: 'yearly' as const }

const PROFILE = { id: 'profile-1', clerk_user_id: null, email: 'alumna@example.com', full_name: null, created_at: '', updated_at: '' }

const EXTERNAL_REF = encodeExternalReference(PLAN.id, PROFILE.id)

function postRequest(searchParams: Record<string, string>): Request {
  const url = new URL('https://curso.maitenmovimiento.cl/api/webhooks/mercadopago')
  for (const [key, value] of Object.entries(searchParams)) url.searchParams.set(key, value)
  return new Request(url, {
    method: 'POST',
    headers: { 'x-signature': 'ts=1,v1=abc', 'x-request-id': 'req-1' },
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  verifyMercadoPagoWebhookSignature.mockImplementation(() => undefined)
  findProfileById.mockResolvedValue(PROFILE)
  findPlanById.mockResolvedValue(PLAN)
  listByCourseId.mockResolvedValue([PLAN])
  hasOtherAuthorizedForPlans.mockResolvedValue(false)
})

describe('POST /api/webhooks/mercadopago', () => {
  it('responde 401 y no procesa nada si la firma es invalida', async () => {
    verifyMercadoPagoWebhookSignature.mockImplementation(() => {
      throw new InvalidWebhookSignatureError(SignatureFailureReason.SignatureMismatch)
    })

    const response = await POST(postRequest({ type: 'payment', 'data.id': '123' }))

    expect(response.status).toBe(401)
    expect(fetchPaymentById).not.toHaveBeenCalled()
  })

  it('otorga acceso via enrollments cuando una suscripcion queda "authorized"', async () => {
    fetchPreapprovalById.mockResolvedValue({
      mercadopagoId: 'preapproval-1',
      externalReference: EXTERNAL_REF,
      status: 'authorized',
      payerEmail: PROFILE.email,
      nextPaymentDate: '2026-09-01T00:00:00Z',
    })

    const response = await POST(postRequest({ type: 'subscription_preapproval', 'data.id': 'preapproval-1' }))

    expect(response.status).toBe(200)
    expect(findProfileById).toHaveBeenCalledWith(PROFILE.id)
    expect(upsertFromMercadoPago).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'authorized', profileId: PROFILE.id, planId: PLAN.id })
    )
    expect(grantAccess).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: PROFILE.id, courseId: PLAN.course_id, source: 'mercadopago' })
    )
  })

  it('nunca resuelve la identidad por payer_email — solo por el profileId codificado en external_reference', async () => {
    fetchPreapprovalById.mockResolvedValue({
      mercadopagoId: 'preapproval-1',
      externalReference: EXTERNAL_REF,
      status: 'authorized',
      // El pagador uso OTRO email en el checkout de MercadoPago — no debe
      // afectar a que perfil se le otorga el acceso.
      payerEmail: 'un-email-completamente-distinto@example.com',
      nextPaymentDate: null,
    })

    await POST(postRequest({ type: 'subscription_preapproval', 'data.id': 'preapproval-1' }))

    expect(findProfileById).toHaveBeenCalledWith(PROFILE.id)
    expect(grantAccess).toHaveBeenCalledWith(expect.objectContaining({ profileId: PROFILE.id }))
  })

  it('no otorga nada si external_reference no trae el profileId (formato viejo o malformado)', async () => {
    fetchPreapprovalById.mockResolvedValue({
      mercadopagoId: 'preapproval-1',
      externalReference: PLAN.id, // formato viejo: solo el plan.id, sin "|profileId"
      status: 'authorized',
      payerEmail: PROFILE.email,
      nextPaymentDate: null,
    })

    await POST(postRequest({ type: 'subscription_preapproval', 'data.id': 'preapproval-1' }))

    expect(findProfileById).not.toHaveBeenCalled()
    expect(grantAccess).not.toHaveBeenCalled()
  })

  it('revoca el enrollment cuando la suscripcion se cancela y no hay otro plan activo del mismo curso', async () => {
    fetchPreapprovalById.mockResolvedValue({
      mercadopagoId: 'preapproval-1',
      externalReference: EXTERNAL_REF,
      status: 'cancelled',
      payerEmail: PROFILE.email,
      nextPaymentDate: null,
    })
    hasOtherAuthorizedForPlans.mockResolvedValue(false)

    await POST(postRequest({ type: 'subscription_preapproval', 'data.id': 'preapproval-1' }))

    expect(grantAccess).not.toHaveBeenCalled()
    expect(setStatusForProfileAndCourse).toHaveBeenCalledWith(PROFILE.id, PLAN.course_id, 'revoked')
  })

  it('NO revoca el enrollment si el perfil tiene otra suscripcion activa para un plan distinto del mismo curso', async () => {
    fetchPreapprovalById.mockResolvedValue({
      mercadopagoId: 'preapproval-1',
      externalReference: EXTERNAL_REF,
      status: 'cancelled',
      payerEmail: PROFILE.email,
      nextPaymentDate: null,
    })
    listByCourseId.mockResolvedValue([PLAN, OTHER_PLAN_SAME_COURSE])
    hasOtherAuthorizedForPlans.mockResolvedValue(true)

    await POST(postRequest({ type: 'subscription_preapproval', 'data.id': 'preapproval-1' }))

    expect(hasOtherAuthorizedForPlans).toHaveBeenCalledWith(
      PROFILE.id,
      [PLAN.id, OTHER_PLAN_SAME_COURSE.id],
      'preapproval-1'
    )
    expect(setStatusForProfileAndCourse).not.toHaveBeenCalled()
  })

  it('otorga acceso cuando un pago unico queda "approved"', async () => {
    fetchPaymentById.mockResolvedValue({
      mercadopagoId: 'payment-1',
      externalReference: EXTERNAL_REF,
      status: 'approved',
      payerEmail: PROFILE.email,
    })

    await POST(postRequest({ type: 'payment', 'data.id': 'payment-1' }))

    expect(grantAccess).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: PROFILE.id, courseId: PLAN.course_id, source: 'mercadopago' })
    )
  })

  it('NO otorga acceso cuando un pago queda "pending" (todavia no se confirmo)', async () => {
    fetchPaymentById.mockResolvedValue({
      mercadopagoId: 'payment-1',
      externalReference: EXTERNAL_REF,
      status: 'pending',
      payerEmail: PROFILE.email,
    })

    await POST(postRequest({ type: 'payment', 'data.id': 'payment-1' }))

    expect(grantAccess).not.toHaveBeenCalled()
  })
})
