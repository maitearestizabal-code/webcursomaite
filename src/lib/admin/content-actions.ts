'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { assertCurrentUserIsAdmin } from '@/lib/admin/admin-auth'
import { createCourseRepo, type CourseRepo } from '@/lib/repositories/course-repo'
import { createBunnyUploadAuthorization, type BunnyUploadAuthorization } from '@/lib/bunny'
import type { ActionResult } from '@/lib/action-result'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const UNIQUE_VIOLATION = '23505'

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === UNIQUE_VIOLATION
}

/**
 * Corrige una condicion de carrera real (revision post-implementacion):
 * nextModuleOrderIndex()/nextLessonOrderIndex() leen el maximo actual y el
 * insert ocurre en un paso separado, sin transaccion. Dos requests
 * concurrentes para el mismo curso/modulo (doble click, dos pestañas) pueden
 * calcular el mismo order_index y chocar contra el `unique(...)` del schema.
 * En vez de fallar con un error generico, se recalcula y reintenta una vez —
 * transparente para quien hizo click.
 */
async function createModuleWithRetry(
  repo: CourseRepo,
  input: { courseId: string; title: string }
) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const orderIndex = await repo.nextModuleOrderIndex(input.courseId)
    try {
      return await repo.createModule({ ...input, orderIndex })
    } catch (error) {
      if (attempt === 0 && isUniqueViolation(error)) continue
      throw error
    }
  }
  throw new Error('createModuleWithRetry: no debería alcanzarse')
}

async function createLessonWithRetry(
  repo: CourseRepo,
  input: { moduleId: string; title: string; bunnyVideoId: string }
) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const orderIndex = await repo.nextLessonOrderIndex(input.moduleId)
    try {
      return await repo.createLesson({ ...input, orderIndex })
    } catch (error) {
      if (attempt === 0 && isUniqueViolation(error)) continue
      throw error
    }
  }
  throw new Error('createLessonWithRetry: no debería alcanzarse')
}

// formData.get() de un campo ausente devuelve `null`, no `undefined` —
// z.optional() solo deja pasar `undefined` (ver misma nota en plans-actions.ts).
const emptyToUndefined = (value: unknown) => (value === null || value === '' ? undefined : value)

const CreateCourseSchema = z.object({
  title: z.string().trim().min(3, { error: 'El título necesita al menos 3 caracteres.' }),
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
})

/**
 * Crea un curso nuevo desde /admin/contenido (spec, seccion 3.2). Reemplaza
 * el flujo manual de pegar inserts en el SQL Editor de Supabase.
 */
export async function createCourseAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = CreateCourseSchema.safeParse({
    title: formData.get('title'),
    slug: formData.get('slug'),
    description: formData.get('description'),
  })
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Datos inválidos.' }
  }

  try {
    await createCourseRepo().createCourse(parsed.data)
  } catch (error) {
    console.error('[admin] createCourseAction fallo', { input: parsed.data, error })
    return { ok: false, message: 'No se pudo crear el curso. ¿El slug ya existe?' }
  }

  revalidatePath('/admin/contenido')
  return { ok: true }
}

const CreateModuleSchema = z.object({
  courseId: z.string().uuid({ error: 'Selecciona un curso válido.' }),
  title: z.string().trim().min(3, { error: 'El título necesita al menos 3 caracteres.' }),
})

export async function createModuleAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = CreateModuleSchema.safeParse({
    courseId: formData.get('courseId'),
    title: formData.get('title'),
  })
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Datos inválidos.' }
  }

  try {
    await createModuleWithRetry(createCourseRepo(), parsed.data)
  } catch (error) {
    console.error('[admin] createModuleAction fallo', { input: parsed.data, error })
    return { ok: false, message: 'No se pudo crear el módulo.' }
  }

  revalidatePath('/admin/contenido')
  return { ok: true }
}

const CreateLessonSchema = z.object({
  moduleId: z.string().uuid({ error: 'Módulo inválido.' }),
  title: z.string().trim().min(3, { error: 'El título necesita al menos 3 caracteres.' }),
  bunnyVideoId: z.string().trim().min(1, { error: 'Falta el video (subida incompleta).' }),
})

/**
 * Se llama DESPUES de que <VideoUploader> termino de subir el archivo a
 * Bunny via TUS (spec, seccion 3.3) — bunnyVideoId ya existe en Bunny para
 * este punto, esta accion solo crea la fila de metadata en Supabase.
 */
export async function createLessonAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = CreateLessonSchema.safeParse({
    moduleId: formData.get('moduleId'),
    title: formData.get('title'),
    bunnyVideoId: formData.get('bunnyVideoId'),
  })
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Datos inválidos.' }
  }

  try {
    await createLessonWithRetry(createCourseRepo(), parsed.data)
  } catch (error) {
    console.error('[admin] createLessonAction fallo', { input: parsed.data, error })
    return { ok: false, message: 'No se pudo guardar la lección.' }
  }

  revalidatePath('/admin/contenido')
  return { ok: true }
}

const DeleteLessonSchema = z.object({
  lessonId: z.string().uuid({ error: 'Lección inválida.' }),
})

export async function deleteLessonAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = DeleteLessonSchema.safeParse({ lessonId: formData.get('lessonId') })
  if (!parsed.success) {
    return { ok: false, message: 'Solicitud inválida.' }
  }

  try {
    await createCourseRepo().deleteLesson(parsed.data.lessonId)
  } catch (error) {
    console.error('[admin] deleteLessonAction fallo', parsed.data, error)
    return { ok: false, message: 'No se pudo borrar la lección.' }
  }

  revalidatePath('/admin/contenido')
  return { ok: true }
}

const DeleteModuleSchema = z.object({
  moduleId: z.string().uuid({ error: 'Módulo inválido.' }),
})

export async function deleteModuleAction(formData: FormData): Promise<ActionResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = DeleteModuleSchema.safeParse({ moduleId: formData.get('moduleId') })
  if (!parsed.success) {
    return { ok: false, message: 'Solicitud inválida.' }
  }

  try {
    await createCourseRepo().deleteModule(parsed.data.moduleId)
  } catch (error) {
    console.error('[admin] deleteModuleAction fallo', parsed.data, error)
    return { ok: false, message: 'No se pudo borrar el módulo (borra primero sus lecciones).' }
  }

  revalidatePath('/admin/contenido')
  return { ok: true }
}

export type UploadAuthorizationResult =
  | { ok: true; authorization: BunnyUploadAuthorization }
  | { ok: false; message: string }

const RequestUploadSchema = z.object({
  title: z.string().trim().min(1, { error: 'Falta el título del video.' }),
})

/**
 * Punto de entrada que llama <VideoUploader> (client component) antes de
 * empezar la subida TUS. Re-verifica admin aca mismo: es una Server Action,
 * entry point independiente del gate de layout (mismo patron que el resto
 * de las acciones de /admin, ver admin-auth.ts).
 */
export async function requestUploadAuthorizationAction(
  title: string
): Promise<UploadAuthorizationResult> {
  try {
    await assertCurrentUserIsAdmin()
  } catch {
    return { ok: false, message: 'No autorizado.' }
  }

  const parsed = RequestUploadSchema.safeParse({ title })
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Título inválido.' }
  }

  try {
    const authorization = await createBunnyUploadAuthorization(parsed.data.title)
    return { ok: true, authorization }
  } catch (error) {
    console.error('[admin] requestUploadAuthorizationAction fallo', { title, error })
    return { ok: false, message: 'No se pudo iniciar la subida a Bunny. Intenta de nuevo.' }
  }
}
