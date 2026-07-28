'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { currentUser } from '@clerk/nextjs/server'
import { assertCurrentUserIsAdmin } from '@/lib/admin/admin-auth'
import { createProfilesRepo } from '@/lib/repositories/profiles-repo'
import { createEnrollmentsRepo } from '@/lib/repositories/enrollments-repo'

export type ActionResult = { ok: true } | { ok: false; message: string }

const GrantAccessSchema = z.object({
  email: z.string().trim().toLowerCase().email({ error: 'Ingresa un email valido.' }),
  courseId: z.string().uuid({ error: 'Selecciona un curso valido.' }),
  accessExpiresAt: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
})

/**
 * Da de alta un enrollment a mano (spec, seccion 5.2). El perfil se crea "en
 * la sombra" por email si la alumna todavia no inicio sesion con Clerk; se
 * reconcilia con ensureProfile() en su primer login (spec, seccion 2.3).
 *
 * Re-verifica admin aqui mismo: el gate de app/admin/layout.tsx no protege
 * a las Server Actions, que son un entry point independiente.
 */
export async function grantAccessAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = GrantAccessSchema.safeParse({
    email: formData.get('email'),
    courseId: formData.get('courseId'),
    accessExpiresAt: formData.get('accessExpiresAt'),
  })
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Datos invalidos.',
    }
  }
  const { email, courseId, accessExpiresAt } = parsed.data

  try {
    const admin = await currentUser()
    const grantedBy = admin?.primaryEmailAddress?.emailAddress ?? 'admin'

    const profilesRepo = createProfilesRepo()
    let profile = await profilesRepo.findByEmail(email)
    if (!profile) {
      const inserted = await profilesRepo.insertProfile({
        clerkUserId: null,
        email,
        fullName: null,
      })
      profile = 'conflict' in inserted ? await profilesRepo.findByEmail(email) : inserted
    }
    if (!profile) throw new Error('No se pudo resolver el perfil del alumno.')

    await createEnrollmentsRepo().grantAccess({
      profileId: profile.id,
      courseId,
      accessExpiresAt: accessExpiresAt ? new Date(accessExpiresAt).toISOString() : null,
      grantedBy,
    })
  } catch (error) {
    console.error('[admin] grantAccessAction fallo', { email, courseId, error })
    return { ok: false, message: 'No se pudo otorgar el acceso. Intenta de nuevo.' }
  }

  revalidatePath('/admin')
  return { ok: true }
}

const SetEnrollmentStatusSchema = z.object({
  enrollmentId: z.string().uuid({ error: 'Enrollment invalido.' }),
  nextStatus: z.enum(['active', 'revoked'], { error: 'Estado invalido.' }),
})

/**
 * Revoca o reactiva un enrollment existente. Se agrego junto a grantAccess
 * (spec, seccion 5.2): sin esto, un error de tipeo en el email al otorgar
 * acceso no tendria forma de corregirse desde la UI.
 */
export async function setEnrollmentStatusAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = SetEnrollmentStatusSchema.safeParse({
    enrollmentId: formData.get('enrollmentId'),
    nextStatus: formData.get('nextStatus'),
  })
  if (!parsed.success) {
    return { ok: false, message: 'Solicitud invalida.' }
  }

  try {
    const repo = createEnrollmentsRepo()
    if (parsed.data.nextStatus === 'revoked') {
      await repo.revokeAccess(parsed.data.enrollmentId)
    } else {
      await repo.reactivateAccess(parsed.data.enrollmentId)
    }
  } catch (error) {
    console.error('[admin] setEnrollmentStatusAction fallo', parsed.data, error)
    return { ok: false, message: 'No se pudo actualizar el acceso.' }
  }

  revalidatePath('/admin')
  return { ok: true }
}
