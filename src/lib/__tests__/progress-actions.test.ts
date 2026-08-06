import { describe, expect, it, vi, beforeEach } from 'vitest'

const requireIdentity = vi.fn()
const ensureProfile = vi.fn()
const findLessonWithCourseId = vi.fn()
const hasCourseAccess = vi.fn()
const markComplete = vi.fn()
const markIncomplete = vi.fn()

vi.mock('@/lib/require-identity', () => ({ requireIdentity: (...args: unknown[]) => requireIdentity(...args) }))
vi.mock('@/lib/ensure-profile', () => ({ ensureProfile: (...args: unknown[]) => ensureProfile(...args) }))
vi.mock('@/lib/repositories/course-repo', () => ({
  createCourseRepo: () => ({ findLessonWithCourseId, hasCourseAccess }),
}))
vi.mock('@/lib/repositories/lesson-progress-repo', () => ({
  createLessonProgressRepo: () => ({ markComplete, markIncomplete }),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const { toggleLessonProgressAction } = await import('../progress-actions')

const IDENTITY = { clerkUserId: 'user_1', email: 'alumna@example.com', fullName: 'Alumna' }
const PROFILE = { id: 'profile-1', clerk_user_id: 'user_1', email: 'alumna@example.com', full_name: 'Alumna', created_at: '', updated_at: '' }
const LESSON_ID = '11111111-1111-4111-8111-111111111111'
const LESSON = {
  id: LESSON_ID,
  module_id: 'module-1',
  course_id: 'course-1',
  title: 'Lección',
  bunny_video_id: 'video-1',
  duration_seconds: null,
  order_index: 1,
  created_at: '',
  updated_at: '',
}

function formData(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

beforeEach(() => {
  vi.resetAllMocks()
  requireIdentity.mockResolvedValue(IDENTITY)
  ensureProfile.mockResolvedValue(PROFILE)
  findLessonWithCourseId.mockResolvedValue(LESSON)
  hasCourseAccess.mockResolvedValue(true)
})

describe('toggleLessonProgressAction', () => {
  it('rechaza un lessonId invalido sin tocar el repo de progreso', async () => {
    const result = await toggleLessonProgressAction(
      formData({ lessonId: 'no-es-uuid', courseSlug: 'curso', completed: 'true' })
    )
    expect(result.ok).toBe(false)
    expect(markComplete).not.toHaveBeenCalled()
  })

  it('devuelve error si la leccion no existe', async () => {
    findLessonWithCourseId.mockResolvedValue(null)

    const result = await toggleLessonProgressAction(
      formData({ lessonId: LESSON_ID, courseSlug: 'curso', completed: 'true' })
    )

    expect(result).toEqual({ ok: false, message: 'Esta lección no existe.' })
    expect(markComplete).not.toHaveBeenCalled()
  })

  it('rechaza marcar progreso en una leccion sin acceso — no confia en el cliente', async () => {
    hasCourseAccess.mockResolvedValue(false)

    const result = await toggleLessonProgressAction(
      formData({ lessonId: LESSON_ID, courseSlug: 'curso', completed: 'true' })
    )

    expect(result).toEqual({ ok: false, message: 'No tienes acceso a esta lección.' })
    expect(markComplete).not.toHaveBeenCalled()
    expect(hasCourseAccess).toHaveBeenCalledWith(IDENTITY.clerkUserId, LESSON.course_id)
  })

  it('marca la leccion como completada cuando hay acceso', async () => {
    const result = await toggleLessonProgressAction(
      formData({ lessonId: LESSON_ID, courseSlug: 'curso', completed: 'true' })
    )

    expect(result).toEqual({ ok: true })
    expect(markComplete).toHaveBeenCalledWith(PROFILE.id, LESSON_ID)
    expect(markIncomplete).not.toHaveBeenCalled()
  })

  it('desmarca la leccion cuando completed=false', async () => {
    const result = await toggleLessonProgressAction(
      formData({ lessonId: LESSON_ID, courseSlug: 'curso', completed: 'false' })
    )

    expect(result).toEqual({ ok: true })
    expect(markIncomplete).toHaveBeenCalledWith(PROFILE.id, LESSON_ID)
    expect(markComplete).not.toHaveBeenCalled()
  })

  it('devuelve un mensaje generico si el repo falla', async () => {
    markComplete.mockRejectedValue(new Error('conexion perdida'))

    const result = await toggleLessonProgressAction(
      formData({ lessonId: LESSON_ID, courseSlug: 'curso', completed: 'true' })
    )

    expect(result).toEqual({ ok: false, message: 'No se pudo guardar el progreso.' })
  })
})
