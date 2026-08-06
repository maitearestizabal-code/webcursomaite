import 'server-only'
import type { SupabaseClient, PostgrestError } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { Course, Enrollment, EnrollmentStatus, Profile } from '@/lib/supabase/types'

export interface EnrollmentWithProfile extends Enrollment {
  profile: Pick<Profile, 'email' | 'full_name'>
}

export type GrantAccessSource = 'manual_admin' | 'mercadopago'

export interface GrantAccessInput {
  profileId: string
  courseId: string
  accessExpiresAt: string | null
  grantedBy: string
  /** Default 'manual_admin' — mantiene el comportamiento actual de /admin. */
  source?: GrantAccessSource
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
  /**
   * Variante para flujos que conocen profileId+courseId pero no un
   * enrollmentId (el webhook de MercadoPago, spec seccion 4.5) — a diferencia
   * de grantAccess() no crea nada si no existia: una suscripcion pausada o
   * cancelada sin acceso previo no tiene nada que revocar.
   */
  setStatusForProfileAndCourse(
    profileId: string,
    courseId: string,
    status: EnrollmentStatus
  ): Promise<Enrollment | null>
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

    async grantAccess({ profileId, courseId, accessExpiresAt, grantedBy, source = 'manual_admin' }) {
      const { data, error } = await supabase
        .from('enrollments')
        .upsert(
          {
            profile_id: profileId,
            course_id: courseId,
            status: 'active',
            access_expires_at: accessExpiresAt,
            granted_by: grantedBy,
            source,
          },
          { onConflict: 'profile_id,course_id' }
        )
        .select()
        .single()
      if (error) throw error
      return data as Enrollment
    },

    async setStatusForProfileAndCourse(profileId, courseId, status) {
      const { data, error } = await supabase
        .from('enrollments')
        .update({ status })
        .eq('profile_id', profileId)
        .eq('course_id', courseId)
        .select()
        .maybeSingle()
      if (error) throw error
      return data as Enrollment | null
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
