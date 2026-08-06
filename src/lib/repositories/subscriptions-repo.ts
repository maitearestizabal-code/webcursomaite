import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type { Subscription, SubscriptionStatus } from '@/lib/supabase/types'

export interface UpsertSubscriptionInput {
  mercadopagoPreapprovalId: string
  profileId: string
  planId: string
  status: SubscriptionStatus
  payerEmail: string | null
  currentPeriodEnd: string | null
}

export interface SubscriptionsRepo {
  /**
   * El webhook de MercadoPago es la unica fuente de escritura (spec, seccion
   * 4.5) — no hay un paso previo que "reserve" la fila antes del pago, se
   * crea/actualiza de una sola vez con el primer evento que llega para ese
   * preapproval_id.
   */
  upsertFromMercadoPago(input: UpsertSubscriptionInput): Promise<Subscription>
  listForProfile(profileId: string): Promise<Subscription[]>
  /**
   * Corrige un bug real (revision post-implementacion, spec seccion 4.5):
   * un mismo curso puede tener varios planes activos (ej. mensual + anual).
   * Antes de revocar el enrollment por la cancelacion de UNA suscripcion, hay
   * que confirmar que el perfil no tenga OTRA suscripcion 'authorized' para un
   * plan distinto que apunte al mismo curso — si la tiene, no se revoca nada.
   */
  hasOtherAuthorizedForPlans(
    profileId: string,
    planIds: string[],
    excludingPreapprovalId: string
  ): Promise<boolean>
}

export function createSubscriptionsRepo(
  supabase: SupabaseClient = getSupabaseServerClient()
): SubscriptionsRepo {
  return {
    async upsertFromMercadoPago({
      mercadopagoPreapprovalId,
      profileId,
      planId,
      status,
      payerEmail,
      currentPeriodEnd,
    }) {
      const { data, error } = await supabase
        .from('subscriptions')
        .upsert(
          {
            mercadopago_preapproval_id: mercadopagoPreapprovalId,
            profile_id: profileId,
            plan_id: planId,
            status,
            payer_email: payerEmail,
            current_period_end: currentPeriodEnd,
          },
          { onConflict: 'mercadopago_preapproval_id' }
        )
        .select()
        .single()
      if (error) throw error
      return data as Subscription
    },

    async listForProfile(profileId) {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('profile_id', profileId)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Subscription[]
    },

    async hasOtherAuthorizedForPlans(profileId, planIds, excludingPreapprovalId) {
      if (planIds.length === 0) return false
      const { data, error } = await supabase
        .from('subscriptions')
        .select('id')
        .eq('profile_id', profileId)
        .eq('status', 'authorized')
        .in('plan_id', planIds)
        .neq('mercadopago_preapproval_id', excludingPreapprovalId)
        .limit(1)
      if (error) throw error
      return (data ?? []).length > 0
    },
  }
}
