import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

/**
 * Cliente de Supabase con la service-role key. Solo se usa desde Server
 * Components, Server Actions y Route Handlers (ver spec, seccion 2.4 y 2.3
 * — la autorizacion se verifica en codigo, no via RLS: las tablas tienen
 * RLS activado sin politicas, asi que esta key es la unica forma de leer).
 */
export function getSupabaseServerClient(): SupabaseClient {
  if (client) return client

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY. Revisa .env.example.'
    )
  }

  client = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return client
}
