'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { assertCurrentUserIsAdmin } from '@/lib/admin/admin-auth'
import { createPlansRepo } from '@/lib/repositories/plans-repo'
import type { ActionResult } from '@/lib/action-result'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// formData.get() de un campo ausente devuelve `null`, no `undefined` — y
// z.optional() solo deja pasar `undefined`, no `null` (a diferencia de
// z.nullable()). intervalMonths es la prueba de esto: su <input> ni siquiera
// se renderiza en el form salvo que billingInterval sea "custom" (ver
// PlansManager), asi que en cualquier otro caso formData.get() SIEMPRE
// devuelve null. z.preprocess normaliza null/'' a undefined antes de que
// z.coerce.number() intente convertirlo (null -> 0 -> falla .positive()).
const emptyToUndefined = (value: unknown) => (value === null || value === '' ? undefined : value)

const CreatePlanSchema = z.object({
  courseId: z.string().uuid({ error: 'Selecciona un curso válido.' }),
  name: z.string().trim().min(3, { error: 'El nombre necesita al menos 3 caracteres.' }),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(SLUG_PATTERN, { error: 'El slug solo puede tener minúsculas, números y guiones.' }),
  description: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .optional()
      .transform((value) => value ?? null)
  ),
  priceAmount: z.coerce.number().int().min(0, { error: 'El precio no puede ser negativo.' }),
  currency: z.string().trim().toUpperCase().length(3, { error: 'Usa un código de moneda ISO (ej. CLP).' }),
  billingInterval: z.enum(['one_time', 'monthly', 'yearly', 'custom'], {
    error: 'Selecciona un tipo de cobro válido.',
  }),
  intervalMonths: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().optional().transform((value) => value ?? null)
  ),
})

/**
 * Crea un plan nuevo (spec, seccion 4.2). Un plan "custom" recurrente cada N
 * meses necesita intervalMonths; el resto lo ignora — se valida a mano en vez
 * de con .refine() para poder dar un mensaje especifico por campo.
 */
export async function createPlanAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = CreatePlanSchema.safeParse({
    courseId: formData.get('courseId'),
    name: formData.get('name'),
    slug: formData.get('slug'),
    description: formData.get('description'),
    priceAmount: formData.get('priceAmount'),
    currency: formData.get('currency'),
    billingInterval: formData.get('billingInterval'),
    intervalMonths: formData.get('intervalMonths'),
  })
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Datos inválidos.' }
  }
  if (parsed.data.billingInterval === 'custom' && !parsed.data.intervalMonths) {
    return { ok: false, message: 'Un plan personalizado necesita cada cuántos meses se cobra.' }
  }

  try {
    await createPlansRepo().createPlan(parsed.data)
  } catch (error) {
    console.error('[admin] createPlanAction fallo', { input: parsed.data, error })
    return { ok: false, message: 'No se pudo crear el plan. ¿El slug ya existe?' }
  }

  revalidatePath('/admin/planes')
  revalidatePath('/planes')
  return { ok: true }
}

const SetPlanActiveSchema = z.object({
  planId: z.string().uuid({ error: 'Plan inválido.' }),
  isActive: z.enum(['true', 'false']).transform((value) => value === 'true'),
})

export async function setPlanActiveAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = SetPlanActiveSchema.safeParse({
    planId: formData.get('planId'),
    isActive: formData.get('isActive'),
  })
  if (!parsed.success) {
    return { ok: false, message: 'Solicitud inválida.' }
  }

  try {
    await createPlansRepo().setActive(parsed.data.planId, parsed.data.isActive)
  } catch (error) {
    console.error('[admin] setPlanActiveAction fallo', parsed.data, error)
    return { ok: false, message: 'No se pudo actualizar el plan.' }
  }

  revalidatePath('/admin/planes')
  revalidatePath('/planes')
  return { ok: true }
}
