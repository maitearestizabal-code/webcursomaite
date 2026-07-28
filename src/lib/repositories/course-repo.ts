import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { Course, CourseModule, Lesson } from '@/lib/supabase/types'

export interface LessonWithCourseId extends Lesson {
  course_id: string
}

export interface CourseRepo {
  findLessonWithCourseId(lessonId: string): Promise<LessonWithCourseId | null>
  hasCourseAccess(clerkUserId: string, courseId: string): Promise<boolean>
  findCourseBySlug(slug: string): Promise<Course | null>
  listModulesWithLessons(
    courseId: string
  ): Promise<Array<CourseModule & { lessons: Lesson[] }>>
  listCourses(): Promise<Course[]>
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
  }
}
