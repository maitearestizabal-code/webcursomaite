import { describe, expect, it } from 'vitest'
import { resolveLessonForViewer } from '@/lib/resolve-lesson-for-viewer'
import type { ProfilesRepo } from '@/lib/repositories/profiles-repo'
import type { CourseRepo, LessonWithCourseId } from '@/lib/repositories/course-repo'
import type { Profile } from '@/lib/supabase/types'

const IDENTITY = { clerkUserId: 'user_1', email: 'alumna@example.com', fullName: 'Alumna' }

function fakeProfilesRepo(existing: Profile): ProfilesRepo {
  return {
    async findById() {
      return existing
    },
    async findByClerkUserId() {
      return existing
    },
    async findByEmail() {
      return existing
    },
    async insertProfile() {
      throw new Error('no deberia insertar: el perfil ya existe en este test')
    },
    async updateProfile() {
      return existing
    },
    async findOrCreateByEmail() {
      return existing
    },
  }
}

function fakeCourseRepo(overrides: Partial<CourseRepo>): CourseRepo {
  return {
    async findLessonWithCourseId() {
      return null
    },
    async hasCourseAccess() {
      return false
    },
    async findCourseBySlug() {
      return null
    },
    async listModulesWithLessons() {
      return []
    },
    async listCourses() {
      return []
    },
    async createCourse() {
      throw new Error('no usado en estos tests')
    },
    async createModule() {
      throw new Error('no usado en estos tests')
    },
    async createLesson() {
      throw new Error('no usado en estos tests')
    },
    async deleteLesson() {
      throw new Error('no usado en estos tests')
    },
    async deleteModule() {
      throw new Error('no usado en estos tests')
    },
    async nextModuleOrderIndex() {
      throw new Error('no usado en estos tests')
    },
    async nextLessonOrderIndex() {
      throw new Error('no usado en estos tests')
    },
    ...overrides,
  }
}

const PROFILE: Profile = {
  id: 'p1',
  clerk_user_id: IDENTITY.clerkUserId,
  email: IDENTITY.email,
  full_name: IDENTITY.fullName,
  created_at: '',
  updated_at: '',
}

const LESSON: LessonWithCourseId = {
  id: 'lesson-1',
  module_id: 'module-1',
  course_id: 'course-1',
  title: 'Bienvenida',
  bunny_video_id: 'video-abc',
  duration_seconds: 300,
  order_index: 1,
  created_at: '',
  updated_at: '',
}

const BUNNY_ENV = { libraryId: '42', tokenAuthKey: 'test-key' }

describe('resolveLessonForViewer', () => {
  it('devuelve not_found cuando la leccion no existe', async () => {
    const result = await resolveLessonForViewer(IDENTITY, 'no-existe', {
      profilesRepo: fakeProfilesRepo(PROFILE),
      courseRepo: fakeCourseRepo({}),
      bunnyEnv: BUNNY_ENV,
    })

    expect(result).toEqual({ kind: 'not_found' })
  })

  it('devuelve locked cuando la leccion existe pero el curso no tiene acceso activo', async () => {
    const result = await resolveLessonForViewer(IDENTITY, LESSON.id, {
      profilesRepo: fakeProfilesRepo(PROFILE),
      courseRepo: fakeCourseRepo({
        findLessonWithCourseId: async () => LESSON,
        hasCourseAccess: async () => false,
      }),
      bunnyEnv: BUNNY_ENV,
    })

    expect(result).toEqual({ kind: 'locked' })
  })

  it('devuelve locked para un enrollment revocado o expirado (hasCourseAccess ya encapsula esa regla)', async () => {
    let calledWith: [string, string] | null = null
    const result = await resolveLessonForViewer(IDENTITY, LESSON.id, {
      profilesRepo: fakeProfilesRepo(PROFILE),
      courseRepo: fakeCourseRepo({
        findLessonWithCourseId: async () => LESSON,
        hasCourseAccess: async (clerkUserId, courseId) => {
          calledWith = [clerkUserId, courseId]
          return false
        },
      }),
      bunnyEnv: BUNNY_ENV,
    })

    expect(result).toEqual({ kind: 'locked' })
    expect(calledWith).toEqual([IDENTITY.clerkUserId, LESSON.course_id])
  })

  it('devuelve ok con un embedUrl firmado cuando hay acceso activo', async () => {
    const result = await resolveLessonForViewer(IDENTITY, LESSON.id, {
      profilesRepo: fakeProfilesRepo(PROFILE),
      courseRepo: fakeCourseRepo({
        findLessonWithCourseId: async () => LESSON,
        hasCourseAccess: async () => true,
      }),
      bunnyEnv: BUNNY_ENV,
      now: () => 1_000_000,
    })

    expect(result.kind).toBe('ok')
    if (result.kind === 'ok') {
      expect(result.embedUrl).toContain(
        `https://iframe.mediadelivery.net/embed/${BUNNY_ENV.libraryId}/${LESSON.bunny_video_id}?token=`
      )
      expect(result.embedUrl).toContain('expires=1014400') // 1_000_000 + 4h
    }
  })

  it('nunca confia en el lessonId del cliente para decidir acceso: siempre recalcula contra el perfil real', async () => {
    let hasCourseAccessCalls = 0
    await resolveLessonForViewer(IDENTITY, LESSON.id, {
      profilesRepo: fakeProfilesRepo(PROFILE),
      courseRepo: fakeCourseRepo({
        findLessonWithCourseId: async () => LESSON,
        hasCourseAccess: async () => {
          hasCourseAccessCalls++
          return true
        },
      }),
      bunnyEnv: BUNNY_ENV,
    })

    expect(hasCourseAccessCalls).toBe(1)
  })
})
