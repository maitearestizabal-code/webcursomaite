import { describe, expect, it, vi, beforeEach } from 'vitest'

const assertCurrentUserIsAdmin = vi.fn()
const createPlan = vi.fn()
const setActive = vi.fn()

vi.mock('@/lib/admin/admin-auth', () => ({
  assertCurrentUserIsAdmin: (...args: unknown[]) => assertCurrentUserIsAdmin(...args),
}))
vi.mock('@/lib/repositories/plans-repo', () => ({
  createPlansRepo: () => ({ createPlan, setActive }),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const { createPlanAction, setPlanActiveAction } = await import('../plans-actions')

function formData(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

const VALID_COURSE_ID = '11111111-1111-4111-8111-111111111111'

beforeEach(() => {
  vi.resetAllMocks()
  assertCurrentUserIsAdmin.mockResolvedValue(undefined)
})

describe('createPlanAction', () => {
  it('rechaza sin autorizacion', async () => {
    assertCurrentUserIsAdmin.mockRejectedValue(new Error('no'))
    const result = await createPlanAction(
      formData({
        courseId: VALID_COURSE_ID,
        name: 'Plan mensual',
        slug: 'plan-mensual',
        priceAmount: '15000',
        currency: 'CLP',
        billingInterval: 'monthly',
      })
    )
    expect(result).toEqual({ ok: false, message: 'No autorizado.' })
    expect(createPlan).not.toHaveBeenCalled()
  })

  it('crea un plan mensual valido', async () => {
    createPlan.mockResolvedValue({ id: 'p1' })

    const result = await createPlanAction(
      formData({
        courseId: VALID_COURSE_ID,
        name: 'Plan mensual',
        slug: 'plan-mensual',
        description: '',
        priceAmount: '15000',
        currency: 'clp',
        billingInterval: 'monthly',
      })
    )

    expect(result).toEqual({ ok: true })
    expect(createPlan).toHaveBeenCalledWith({
      courseId: VALID_COURSE_ID,
      name: 'Plan mensual',
      slug: 'plan-mensual',
      description: null,
      priceAmount: 15000,
      currency: 'CLP',
      billingInterval: 'monthly',
      intervalMonths: null,
    })
  })

  it('rechaza un plan "custom" sin intervalMonths, sin llegar a llamar al repo', async () => {
    const result = await createPlanAction(
      formData({
        courseId: VALID_COURSE_ID,
        name: 'Plan trimestral',
        slug: 'plan-trimestral',
        priceAmount: '30000',
        currency: 'CLP',
        billingInterval: 'custom',
      })
    )

    expect(result.ok).toBe(false)
    expect(createPlan).not.toHaveBeenCalled()
  })

  it('crea un plan "custom" con intervalMonths', async () => {
    createPlan.mockResolvedValue({ id: 'p2' })

    const result = await createPlanAction(
      formData({
        courseId: VALID_COURSE_ID,
        name: 'Plan trimestral',
        slug: 'plan-trimestral',
        priceAmount: '30000',
        currency: 'CLP',
        billingInterval: 'custom',
        intervalMonths: '3',
      })
    )

    expect(result).toEqual({ ok: true })
    expect(createPlan).toHaveBeenCalledWith(expect.objectContaining({ intervalMonths: 3 }))
  })

  it('rechaza un precio negativo', async () => {
    const result = await createPlanAction(
      formData({
        courseId: VALID_COURSE_ID,
        name: 'Plan',
        slug: 'plan',
        priceAmount: '-100',
        currency: 'CLP',
        billingInterval: 'one_time',
      })
    )
    expect(result.ok).toBe(false)
    expect(createPlan).not.toHaveBeenCalled()
  })
})

describe('setPlanActiveAction', () => {
  it('activa/desactiva segun el valor recibido', async () => {
    setActive.mockResolvedValue({ id: 'p1', is_active: false })

    const result = await setPlanActiveAction(formData({ planId: VALID_COURSE_ID, isActive: 'false' }))

    expect(result).toEqual({ ok: true })
    expect(setActive).toHaveBeenCalledWith(VALID_COURSE_ID, false)
  })

  it('rechaza sin autorizacion', async () => {
    assertCurrentUserIsAdmin.mockRejectedValue(new Error('no'))
    const result = await setPlanActiveAction(formData({ planId: VALID_COURSE_ID, isActive: 'true' }))
    expect(result).toEqual({ ok: false, message: 'No autorizado.' })
    expect(setActive).not.toHaveBeenCalled()
  })
})
