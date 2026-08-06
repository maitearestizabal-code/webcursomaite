import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { Course, CourseModule, Lesson } from '@/lib/supabase/types'

export interface LessonWithCourseId extends Lesson {
  course_id: string
}

export interface CreateCourseInput {
  slug: string
  title: string
  description: string | null
}

export interface CreateModuleInput {
  courseId: string
  title: string
  orderIndex: number
}

export interface CreateLessonInput {
  moduleId: string
  title: string
  bunnyVideoId: string
  orderIndex: number
}

export interface CourseRepo {
  findLessonWithCourseId(lessonId: string): Promise<LessonWithCourseId | null>
  hasCourseAccess(clerkUserId: string, courseId: string): Promise<boolean>
  findCourseBySlug(slug: string): Promise<Course | null>
  listModulesWithLessons(
    courseId: string
  ): Promise<Array<CourseModule & { lessons: Lesson[] }>>
  listCourses(): Promise<Course[]>
  createCourse(input: CreateCourseInput): Promise<Course>
  createModule(input: CreateModuleInput): Promise<CourseModule>
  createLesson(input: CreateLessonInput): Promise<Lesson>
  deleteLesson(lessonId: string): Promise<void>
  deleteModule(moduleId: string): Promise<void>
  nextModuleOrderIndex(courseId: string): Promise<number>
  nextLessonOrderIndex(moduleId: string): Promise<number>
}

export function createCourseRepo(
  supabase: SupabaseClient = getSupabaseServerClient()
): CourseRepo {
  return {
    async findLessonWithCourseId(lessonId) {
      const { data, error } = await supabase
        .from('lessons')
        .select('*, modules!inner(course_id)')
        .eq('id', lessonId)
        .maybeSingle()
      if (error) throw error
      if (!data) return null

      const { modules, ...lesson } = data as Lesson & {
        modules: { course_id: string }
      }
      return { ...lesson, course_id: modules.course_id }
    },

    async hasCourseAccess(clerkUserId, courseId) {
      const { data, error } = await supabase.rpc('has_course_access', {
        p_clerk_user_id: clerkUserId,
        p_course_id: courseId,
      })
      if (error) throw error
      return Boolean(data)
    },

    async findCourseBySlug(slug) {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('slug', slug)
        .maybeSingle()
      if (error) throw error
      return data as Course | null
    },

    async listModulesWithLessons(courseId) {
      const { data, error } = await supabase
        .from('modules')
        .select('*, lessons(*)')
        .eq('course_id', courseId)
        .order('order_index', { ascending: true })
      if (error) throw error

      return (data ?? []).map((row) => {
        const { lessons, ...courseModule } = row as CourseModule & {
          lessons: Lesson[]
        }
        return {
          ...courseModule,
          lessons: [...lessons].sort((a, b) => a.order_index - b.order_index),
        }
      })
    },

    async listCourses() {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as Course[]
    },

    async createCourse({ slug, title, description }) {
      const { data, error } = await supabase
        .from('courses')
        .insert({ slug, title, description })
        .select()
        .single()
      if (error) throw error
      return data as Course
    },

    async createModule({ courseId, title, orderIndex }) {
      const { data, error } = await supabase
        .from('modules')
        .insert({ course_id: courseId, title, order_index: orderIndex })
        .select()
        .single()
      if (error) throw error
      return data as CourseModule
    },

    async createLesson({ moduleId, title, bunnyVideoId, orderIndex }) {
      const { data, error } = await supabase
        .from('lessons')
        .insert({
          module_id: moduleId,
          title,
          bunny_video_id: bunnyVideoId,
          order_index: orderIndex,
        })
        .select()
        .single()
      if (error) throw error
      return data as Lesson
    },

    async deleteLesson(lessonId) {
      const { error } = await supabase.from('lessons').delete().eq('id', lessonId)
      if (error) throw error
    },

    async deleteModule(moduleId) {
      const { error } = await supabase.from('modules').delete().eq('id', moduleId)
      if (error) throw error
    },

    // order_index arranca en 1 (spec, seccion 2.2: unique (course_id, order_index)).
    // Se calcula como max+1 en vez de count+1 para que sobrevivir borrados no
    // reutilice un indice ya liberado y choque con el unique constraint.
    async nextModuleOrderIndex(courseId) {
      const { data, error } = await supabase
        .from('modules')
        .select('order_index')
        .eq('course_id', courseId)
        .order('order_index', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) throw error
      return (data?.order_index ?? 0) + 1
    },

    async nextLessonOrderIndex(moduleId) {
      const { data, error } = await supabase
        .from('lessons')
        .select('order_index')
        .eq('module_id', moduleId)
        .order('order_index', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) throw error
      return (data?.order_index ?? 0) + 1
    },
  }
}
