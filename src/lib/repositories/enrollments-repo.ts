import 'server-only'
import type { SupabaseClient, PostgrestError } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { Course, Enrollment, Profile } from '@/lib/supabase/types'

export interface EnrollmentWithProfile extends Enrollment {
  profile: Pick<Profile, 'email' | 'full_name'>
}

export interface GrantAccessInput {
  profileId: string
  courseId: string
  accessExpiresAt: string | null
  grantedBy: string
}

const UNIQUE_VIOLATION = '23505'

function isUniqueViolation(error: PostgrestError): boolean {
  return error.code === UNIQUE_VIOLATION
}

export interface EnrollmentsRepo {
  listForCourse(courseId: string): Promise<EnrollmentWithProfile[]>
  listActiveCoursesForProfile(profileId: string): Promise<Course[]>
  grantAccess(input: GrantAccessInput): Promise<Enrollment>
  revokeAccess(enrollmentId: string): Promise<Enrollment>
  reactivateAccess(enrollmentId: string): Promise<Enrollment>
}

export function createEnrollmentsRepo(
  supabase: SupabaseClient = getSupabaseServerClient()
): EnrollmentsRepo {
  return {
    async listForCourse(courseId) {
      const { data, error } = await supabase
        .from('enrollments')
        .select('*, profiles!inner(email, full_name)')
        .eq('course_id', courseId)
        .order('created_at', { ascending: false })
      if (error) throw error

      return (data ?? []).map((row) => {
        const { profiles, ...enrollment } = row as Enrollment & {
          profiles: Pick<Profile, 'email' | 'full_name'>
        }
        return { ...enrollment, profile: profiles }
      })
    },

    async listActiveCoursesForProfile(profileId) {
      const nowIso = new Date().toISOString()
      const { data, error } = await supabase
        .from('enrollments')
        .select('courses!inner(*)')
        .eq('profile_id', profileId)
        .eq('status', 'active')
        .or(`access_expires_at.is.null,access_expires_at.gt.${nowIso}`)
      if (error) throw error

      return (data ?? []).map((row) => (row as unknown as { courses: Course }).courses)
    },

    async grantAccess({ profileId, courseId, accessExpiresAt, grantedBy }) {
      const { data, error } = await supabase
        .from('enrollments')
        .upsert(
          {
            profile_id: profileId,
            course_id: courseId,
            status: 'active',
            access_expires_at: accessExpiresAt,
            granted_by: grantedBy,
          },
          { onConflict: 'profile_id,course_id' }
        )
        .select()
        .single()
      if (error) throw error
      return data as Enrollment
    },

    async revokeAccess(enrollmentId) {
      const { data, error } = await supabase
        .from('enrollments')
        .update({ status: 'revoked' })
        .eq('id', enrollmentId)
        .select()
        .single()
      if (error) throw error
      return data as Enrollment
    },

    async reactivateAccess(enrollmentId) {
      const { data, error } = await supabase
        .from('enrollments')
        .update({ status: 'active' })
        .eq('id', enrollmentId)
        .select()
        .single()
      if (error) throw error
      return data as Enrollment
    },
  }
}

export { isUniqueViolation }
