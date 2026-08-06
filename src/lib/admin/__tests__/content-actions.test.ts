import { describe, expect, it, vi, beforeEach } from 'vitest'

const assertCurrentUserIsAdmin = vi.fn()
const createCourse = vi.fn()
const createModule = vi.fn()
const createLesson = vi.fn()
const deleteLesson = vi.fn()
const deleteModule = vi.fn()
const nextModuleOrderIndex = vi.fn()
const nextLessonOrderIndex = vi.fn()
const createBunnyUploadAuthorization = vi.fn()

vi.mock('@/lib/admin/admin-auth', () => ({
  assertCurrentUserIsAdmin: (...args: unknown[]) => assertCurrentUserIsAdmin(...args),
}))
vi.mock('@/lib/repositories/course-repo', () => ({
  createCourseRepo: () => ({
    createCourse,
    createModule,
    createLesson,
    deleteLesson,
    deleteModule,
    nextModuleOrderIndex,
    nextLessonOrderIndex,
  }),
}))
vi.mock('@/lib/bunny', () => ({
  createBunnyUploadAuthorization: (...args: unknown[]) => createBunnyUploadAuthorization(...args),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const {
  createCourseAction,
  createModuleAction,
  createLessonAction,
  deleteLessonAction,
  deleteModuleAction,
  requestUploadAuthorizationAction,
} = await import('../content-actions')

function formData(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

beforeEach(() => {
  vi.resetAllMocks()
  assertCurrentUserIsAdmin.mockResolvedValue(undefined)
})

describe('createCourseAction', () => {
  it('rechaza sin autorizacion antes de tocar el repo', async () => {
    assertCurrentUserIsAdmin.mockRejectedValue(new Error('no autorizado'))

    const result = await createCourseAction(formData({ title: 'Curso', slug: 'curso', description: '' }))

    expect(result).toEqual({ ok: false, message: 'No autorizado.' })
    expect(createCourse).not.toHaveBeenCalled()
  })

  it('rechaza un slug con mayusculas o espacios sin llamar al repo', async () => {
    const result = await createCourseAction(formData({ title: 'Curso', slug: 'Curso Malo', description: '' }))

    expect(result.ok).toBe(false)
    expect(createCourse).not.toHaveBeenCalled()
  })

  it('crea el curso con description=null cuando el campo viene vacio', async () => {
    createCourse.mockResolvedValue({ id: 'c1' })

    const result = await createCourseAction(formData({ title: 'Curso Nuevo', slug: 'curso-nuevo', description: '' }))

    expect(result).toEqual({ ok: true })
    expect(createCourse).toHaveBeenCalledWith({ title: 'Curso Nuevo', slug: 'curso-nuevo', description: null })
  })

  it('devuelve un mensaje generico (no el error crudo de Postgres) si el repo falla', async () => {
    createCourse.mockRejectedValue(new Error('duplicate key value violates unique constraint'))

    const result = await createCourseAction(formData({ title: 'Curso', slug: 'curso-x', description: '' }))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).not.toMatch(/duplicate key/)
  })
})

describe('createModuleAction', () => {
  it('calcula el order_index via nextModuleOrderIndex antes de crear', async () => {
    nextModuleOrderIndex.mockResolvedValue(3)
    createModule.mockResolvedValue({ id: 'm1' })

    const result = await createModuleAction(
      formData({ courseId: '11111111-1111-4111-8111-111111111111', title: 'Módulo 3' })
    )

    expect(result).toEqual({ ok: true })
    expect(createModule).toHaveBeenCalledWith({
      courseId: '11111111-1111-4111-8111-111111111111',
      title: 'Módulo 3',
      orderIndex: 3,
    })
  })

  it('rechaza un courseId que no es UUID', async () => {
    const result = await createModuleAction(formData({ courseId: 'no-es-uuid', title: 'Módulo' }))
    expect(result.ok).toBe(false)
    expect(createModule).not.toHaveBeenCalled()
  })

  it('reintenta una vez si createModule choca por unique_violation (condicion de carrera)', async () => {
    nextModuleOrderIndex.mockResolvedValueOnce(3).mockResolvedValueOnce(4)
    createModule
      .mockRejectedValueOnce({ code: '23505', message: 'duplicate key' })
      .mockResolvedValueOnce({ id: 'm2' })

    const result = await createModuleAction(
      formData({ courseId: '11111111-1111-4111-8111-111111111111', title: 'Módulo concurrente' })
    )

    expect(result).toEqual({ ok: true })
    expect(nextModuleOrderIndex).toHaveBeenCalledTimes(2)
    expect(createModule).toHaveBeenNthCalledWith(2, expect.objectContaining({ orderIndex: 4 }))
  })

  it('no reintenta mas de una vez — si vuelve a chocar, devuelve error', async () => {
    nextModuleOrderIndex.mockResolvedValue(3)
    createModule.mockRejectedValue({ code: '23505', message: 'duplicate key' })

    const result = await createModuleAction(
      formData({ courseId: '11111111-1111-4111-8111-111111111111', title: 'Módulo' })
    )

    expect(result.ok).toBe(false)
    expect(createModule).toHaveBeenCalledTimes(2)
  })
})

describe('createLessonAction', () => {
  it('rechaza si bunnyVideoId viene vacio (subida incompleta)', async () => {
    const result = await createLessonAction(
      formData({ moduleId: '11111111-1111-4111-8111-111111111111', title: 'Lección', bunnyVideoId: '' })
    )
    expect(result.ok).toBe(false)
    expect(createLesson).not.toHaveBeenCalled()
  })

  it('crea la leccion con el order_index calculado', async () => {
    nextLessonOrderIndex.mockResolvedValue(2)
    createLesson.mockResolvedValue({ id: 'l1' })

    const result = await createLessonAction(
      formData({
        moduleId: '11111111-1111-4111-8111-111111111111',
        title: 'Lección 2',
        bunnyVideoId: 'video-guid',
      })
    )

    expect(result).toEqual({ ok: true })
    expect(createLesson).toHaveBeenCalledWith({
      moduleId: '11111111-1111-4111-8111-111111111111',
      title: 'Lección 2',
      bunnyVideoId: 'video-guid',
      orderIndex: 2,
    })
  })

  it('reintenta una vez si createLesson choca por unique_violation (condicion de carrera)', async () => {
    nextLessonOrderIndex.mockResolvedValueOnce(2).mockResolvedValueOnce(3)
    createLesson
      .mockRejectedValueOnce({ code: '23505', message: 'duplicate key' })
      .mockResolvedValueOnce({ id: 'l2' })

    const result = await createLessonAction(
      formData({
        moduleId: '11111111-1111-4111-8111-111111111111',
        title: 'Lección concurrente',
        bunnyVideoId: 'video-guid',
      })
    )

    expect(result).toEqual({ ok: true })
    expect(createLesson).toHaveBeenNthCalledWith(2, expect.objectContaining({ orderIndex: 3 }))
  })
})

describe('deleteLessonAction / deleteModuleAction', () => {
  it('rechaza sin autorizacion', async () => {
    assertCurrentUserIsAdmin.mockRejectedValue(new Error('no'))
    const result = await deleteLessonAction(formData({ lessonId: '11111111-1111-4111-8111-111111111111' }))
    expect(result).toEqual({ ok: false, message: 'No autorizado.' })
    expect(deleteLesson).not.toHaveBeenCalled()
  })

  it('borra la leccion cuando el id es valido', async () => {
    const result = await deleteLessonAction(formData({ lessonId: '11111111-1111-4111-8111-111111111111' }))
    expect(result).toEqual({ ok: true })
    expect(deleteLesson).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111')
  })

  it('borra el modulo cuando el id es valido', async () => {
    const result = await deleteModuleAction(formData({ moduleId: '11111111-1111-4111-8111-111111111111' }))
    expect(result).toEqual({ ok: true })
    expect(deleteModule).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111')
  })
})

describe('requestUploadAuthorizationAction', () => {
  it('rechaza sin autorizacion antes de llamar a Bunny', async () => {
    assertCurrentUserIsAdmin.mockRejectedValue(new Error('no'))
    const result = await requestUploadAuthorizationAction('Lección 1')
    expect(result).toEqual({ ok: false, message: 'No autorizado.' })
    expect(createBunnyUploadAuthorization).not.toHaveBeenCalled()
  })

  it('rechaza un titulo vacio', async () => {
    const result = await requestUploadAuthorizationAction('   ')
    expect(result.ok).toBe(false)
    expect(createBunnyUploadAuthorization).not.toHaveBeenCalled()
  })

  it('devuelve la autorizacion cuando Bunny responde bien', async () => {
    createBunnyUploadAuthorization.mockResolvedValue({
      videoId: 'v1',
      libraryId: '721441',
      expirationTime: 1000,
      signature: 'sig',
    })

    const result = await requestUploadAuthorizationAction('Lección 1')

    expect(result).toEqual({
      ok: true,
      authorization: { videoId: 'v1', libraryId: '721441', expirationTime: 1000, signature: 'sig' },
    })
  })

  it('devuelve un mensaje generico si Bunny falla', async () => {
    createBunnyUploadAuthorization.mockRejectedValue(new Error('Bunny respondio 401'))

    const result = await requestUploadAuthorizationAction('Lección 1')

    expect(result).toEqual({ ok: false, message: 'No se pudo iniciar la subida a Bunny. Intenta de nuevo.' })
  })
})
