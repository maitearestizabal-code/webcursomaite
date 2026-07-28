export interface Profile {
  id: string
  clerk_user_id: string | null
  email: string
  full_name: string | null
  created_at: string
  updated_at: string
}

export interface Course {
  id: string
  slug: string
  title: string
  description: string | null
  created_at: string
  updated_at: string
}

export interface CourseModule {
  id: string
  course_id: string
  title: string
  order_index: number
  created_at: string
  updated_at: string
}

export interface Lesson {
  id: string
  module_id: string
  title: string
  bunny_video_id: string
  duration_seconds: number | null
  order_index: number
  created_at: string
  updated_at: string
}

export type EnrollmentStatus = 'active' | 'revoked'
export type EnrollmentSource = 'manual_admin' | 'hotmart' | 'stripe' | 'flow'

export interface Enrollment {
  id: string
  profile_id: string
  course_id: string
  status: EnrollmentStatus
  access_expires_at: string | null
  source: EnrollmentSource
  granted_by: string | null
  created_at: string
  updated_at: string
}
