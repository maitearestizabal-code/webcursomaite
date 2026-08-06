import { describe, expect, it, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const requireIdentity = vi.fn()
const ensureProfile = vi.fn()
const findById = vi.fn()
const isMercadoPagoConfigured = vi.fn()
const createCheckoutForPlan = vi.fn()

vi.mock('@/lib/require-identity', () => ({ requireIdentity: (...args: unknown[]) => requireIdentity(...args) }))
vi.mock('@/lib/ensure-profile', () => ({ ensureProfile: (...args: unknown[]) => ensureProfile(...args) }))
vi.mock('@/lib/repositories/plans-repo', () => ({ createPlansRepo: () => ({ findById }) }))
vi.mock('@/lib/mercadopago', () => ({
  isMercadoPagoConfigured: (...args: unknown[]) => isMercadoPagoConfigured(...args),
  createCheckoutForPlan: (...args: unknown[]) => createCheckoutForPlan(...args),
}))

const { startCheckoutAction } = await import('../checkout-actions')

const IDENTITY = { clerkUserId: 'user_1', email: 'alumna@example.com', fullName: 'Alumna' }
const PROFILE = { id: 'profile-1', clerk_user_id: 'user_1', email: 'alumna@example.com', full_name: 'Alumna', created_at: '', updated_at: '' }
const PLAN_ID = '11111111-1111-4111-8111-111111111111'
const ACTIVE_PLAN = {
  id: PLAN_ID,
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

beforeEach(() => {
  vi.resetAllMocks()
  requireIdentity.mockResolvedValue(IDENTITY)
  ensureProfile.mockResolvedValue(PROFILE)
})

describe('startCheckoutAction', () => {
  it('rechaza un planId que no es UUID sin llamar a MercadoPago', async () => {
    const result = await startCheckoutAction('no-es-uuid')
    expect(result).toEqual({ ok: false, message: 'Plan inválido.' })
    expect(isMercadoPagoConfigured).not.toHaveBeenCalled()
  })

  it('muestra "no habilitado" en vez de intentar el checkout si MercadoPago no esta configurado', async () => {
    isMercadoPagoConfigured.mockReturnValue(false)

    const result = await startCheckoutAction(PLAN_ID)

    expect(result).toEqual({ ok: false, message: 'Los pagos en línea todavía no están habilitados.' })
    expect(requireIdentity).not.toHaveBeenCalled()
    expect(createCheckoutForPlan).not.toHaveBeenCalled()
  })

  it('rechaza un plan inactivo', async () => {
    isMercadoPagoConfigured.mockReturnValue(true)
    findById.mockResolvedValue({ ...ACTIVE_PLAN, is_active: false })

    const result = await startCheckoutAction(PLAN_ID)

    expect(result).toEqual({ ok: false, message: 'Este plan ya no está disponible.' })
    expect(createCheckoutForPlan).not.toHaveBeenCalled()
  })

  it('rechaza un plan que no existe', async () => {
    isMercadoPagoConfigured.mockReturnValue(true)
    findById.mockResolvedValue(null)

    const result = await startCheckoutAction(PLAN_ID)

    expect(result).toEqual({ ok: false, message: 'Este plan ya no está disponible.' })
  })

  it('redirige al init_point cuando todo esta bien', async () => {
    isMercadoPagoConfigured.mockReturnValue(true)
    findById.mockResolvedValue(ACTIVE_PLAN)
    createCheckoutForPlan.mockResolvedValue({ initPoint: 'https://mp.example.com/checkout/123', mercadopagoId: 'mp-1', kind: 'preapproval' })

    const result = await startCheckoutAction(PLAN_ID)

    expect(result).toEqual({ ok: true, redirectUrl: 'https://mp.example.com/checkout/123' })
    // profileId es critico (spec 4.5, correccion post-revision): sin esto el
    // webhook no tiene forma verificada de saber a que perfil otorgar acceso.
    expect(createCheckoutForPlan).toHaveBeenCalledWith(
      expect.objectContaining({ plan: ACTIVE_PLAN, profileId: PROFILE.id, payerEmail: PROFILE.email })
    )
  })

  it('devuelve un mensaje generico si MercadoPago falla al crear el checkout', async () => {
    isMercadoPagoConfigured.mockReturnValue(true)
    findById.mockResolvedValue(ACTIVE_PLAN)
    createCheckoutForPlan.mockRejectedValue(new Error('MercadoPago 500'))

    const result = await startCheckoutAction(PLAN_ID)

    expect(result).toEqual({ ok: false, message: 'No se pudo iniciar el pago. Intenta de nuevo.' })
  })

  it('invariante de arquitectura: este archivo nunca importa enrollments-repo (spec 4.5 — solo el webhook otorga acceso)', () => {
    // process.cwd() es la raiz del repo cuando corre `vitest run` — import.meta.url
    // no resuelve a un file:// utilizable bajo este entorno jsdom.
    const sourcePath = path.join(process.cwd(), 'src', 'lib', 'checkout-actions.ts')
    const source = readFileSync(sourcePath, 'utf8')
    expect(source).not.toMatch(/enrollments-repo/)
  })
})
