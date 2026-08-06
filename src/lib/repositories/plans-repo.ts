import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { Plan, BillingInterval } from '@/lib/supabase/types'

export interface CreatePlanInput {
  courseId: string
  slug: string
  name: string
  description: string | null
  priceAmount: number
  currency: string
  billingInterval: BillingInterval
  intervalMonths: number | null
}

export interface PlansRepo {
  listAll(): Promise<Plan[]>
  listActive(): Promise<Plan[]>
  listByCourseId(courseId: string): Promise<Plan[]>
  findById(planId: string): Promise<Plan | null>
  createPlan(input: CreatePlanInput): Promise<Plan>
  setActive(planId: string, isActive: boolean): Promise<Plan>
}

export function createPlansRepo(
  supabase: SupabaseClient = getSupabaseServerClient()
): PlansRepo {
  return {
    async listAll() {
      const { data, error } = await supabase
        .from('plans')
        .select('*')
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as Plan[]
    },

    async listActive() {
      const { data, error } = await supabase
        .from('plans')
        .select('*')
        .eq('is_active', true)
        .order('price_amount', { ascending: true })
      if (error) throw error
      return (data ?? []) as Plan[]
    },

    async listByCourseId(courseId) {
      const { data, error } = await supabase.from('plans').select('*').eq('course_id', courseId)
      if (error) throw error
      return (data ?? []) as Plan[]
    },

    async findById(planId) {
      const { data, error } = await supabase
        .from('plans')
        .select('*')
        .eq('id', planId)
        .maybeSingle()
      if (error) throw error
      return data as Plan | null
    },

    async createPlan({
      courseId,
      slug,
      name,
      description,
      priceAmount,
      currency,
      billingInterval,
      intervalMonths,
    }) {
      const { data, error } = await supabase
        .from('plans')
        .insert({
          course_id: courseId,
          slug,
          name,
          description,
          price_amount: priceAmount,
          currency,
          billing_interval: billingInterval,
          interval_months: intervalMonths,
        })
        .select()
        .single()
      if (error) throw error
      return data as Plan
    },

    async setActive(planId, isActive) {
      const { data, error } = await supabase
        .from('plans')
        .update({ is_active: isActive })
        .eq('id', planId)
        .select()
        .single()
      if (error) throw error
      return data as Plan
    },
  }
}
