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
export type EnrollmentSource = 'manual_admin' | 'hotmart' | 'stripe' | 'flow' | 'mercadopago'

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

export interface LessonProgress {
  id: string
  profile_id: string
  lesson_id: string
  completed_at: string
}

export type BillingInterval = 'one_time' | 'monthly' | 'yearly' | 'custom'

export interface Plan {
  id: string
  course_id: string
  slug: string
  name: string
  description: string | null
  price_amount: number
  currency: string
  billing_interval: BillingInterval
  interval_months: number | null
  is_active: boolean
  created_at: string
  updated_at: string
}

// Estados tal cual los devuelve la API de PreApproval de MercadoPago.
// No existe un "active" propio: "authorized" es el estado de una suscripcion
// vigente cobrando con normalidad.
export type SubscriptionStatus = 'pending' | 'authorized' | 'paused' | 'cancelled'

export interface Subscription {
  id: string
  profile_id: string
  plan_id: string
  status: SubscriptionStatus
  mercadopago_preapproval_id: string | null
  payer_email: string | null
  current_period_end: string | null
  created_at: string
  updated_at: string
}
