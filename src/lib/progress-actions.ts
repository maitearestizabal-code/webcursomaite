'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { requireIdentity } from '@/lib/require-identity'
import { ensureProfile } from '@/lib/ensure-profile'
import { createCourseRepo } from '@/lib/repositories/course-repo'
import { createLessonProgressRepo } from '@/lib/repositories/lesson-progress-repo'
import type { ActionResult } from '@/lib/action-result'

const ToggleProgressSchema = z.object({
  lessonId: z.string().uuid({ error: 'Lección inválida.' }),
  courseSlug: z.string().trim().min(1),
  completed: z.enum(['true', 'false']).transform((value) => value === 'true'),
})

/**
 * Marca/desmarca una leccion como completada (spec de diseño, seccion 2 —
 * progreso del alumno, explicitamente fuera de alcance del spec original).
 * Re-verifica acceso al curso antes de escribir: sin esto, cualquier alumna
 * logueada podria marcar como completada una leccion de un curso al que no
 * tiene acceso con solo conocer su UUID.
 */
export async function toggleLessonProgressAction(formData: FormData): Promise<ActionResult> {
  const parsed = ToggleProgressSchema.safeParse({
    lessonId: formData.get('lessonId'),
    courseSlug: formData.get('courseSlug'),
    completed: formData.get('completed'),
  })
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Solicitud inválida.' }
  }

  const identity = await requireIdentity()
  const profile = await ensureProfile(identity)

  const courseRepo = createCourseRepo()
  const lesson = await courseRepo.findLessonWithCourseId(parsed.data.lessonId)
  if (!lesson) {
    return { ok: false, message: 'Esta lección no existe.' }
  }

  const hasAccess = await courseRepo.hasCourseAccess(identity.clerkUserId, lesson.course_id)
  if (!hasAccess) {
    return { ok: false, message: 'No tienes acceso a esta lección.' }
  }

  try {
    const progressRepo = createLessonProgressRepo()
    if (parsed.data.completed) {
      await progressRepo.markComplete(profile.id, parsed.data.lessonId)
    } else {
      await progressRepo.markIncomplete(profile.id, parsed.data.lessonId)
    }
  } catch (error) {
    console.error('[progress] toggleLessonProgressAction fallo', { input: parsed.data, error })
    return { ok: false, message: 'No se pudo guardar el progreso.' }
  }

  revalidatePath(`/curso/${parsed.data.courseSlug}`)
  revalidatePath('/dashboard')
  return { ok: true }
}
