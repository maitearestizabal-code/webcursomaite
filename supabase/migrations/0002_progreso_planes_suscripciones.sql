-- Migracion 0002: progreso de alumno, planes y suscripciones recurrentes.
-- Ver docs/superpowers/specs/2026-08-06-panel-contenido-diseno-pagos.md, seccion 2.
--
-- Requiere que supabase/schema.sql ya se haya corrido (usa set_updated_at(),
-- citext y pgcrypto definidos ahi). Correr este archivo una sola vez en el
-- SQL Editor de Supabase, igual que el schema original.

-- ---------------------------------------------------------------- lesson_progress
-- Registra que una alumna terminio una leccion. Se marca a mano desde un boton
-- en el reproductor (no hay webhook de Bunny que confirme reproduccion real) —
-- es una limitacion conocida, documentada en el spec.
create table lesson_progress (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles(id) on delete cascade,
  lesson_id    uuid not null references lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique (profile_id, lesson_id)
);
create index lesson_progress_profile_id_idx on lesson_progress(profile_id);

-- ---------------------------------------------------------------- plans
-- Un plan vende acceso a UN curso (course_id). price_amount esta en la unidad
-- minima de la moneda sin decimales (CLP no tiene decimales, por lo que aca
-- price_amount = pesos chilenos tal cual, no centavos).
create table plans (
  id               uuid primary key default gen_random_uuid(),
  course_id        uuid not null references courses(id) on delete cascade,
  slug             text not null unique,
  name             text not null,
  description      text,
  price_amount     integer not null check (price_amount >= 0),
  currency         text not null default 'CLP',
  billing_interval text not null default 'one_time'
                     check (billing_interval in ('one_time', 'monthly', 'yearly', 'custom')),
  interval_months  integer check (interval_months > 0), -- solo si billing_interval = 'custom'
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index plans_course_id_idx on plans(course_id);

-- ---------------------------------------------------------------- subscriptions
-- Registra el estado de facturacion de un plan recurrente contratado via
-- MercadoPago. NO es la fuente de verdad del acceso — esa sigue siendo
-- enrollments/has_course_access() (spec original, seccion 2.1). El webhook de
-- MercadoPago escribe aca Y ademas hace upsert en enrollments; si algun dia
-- se desconectan, enrollments sigue mandando.
--
-- Los valores de status son los mismos 4 que devuelve la API de PreApproval
-- de MercadoPago tal cual (pending/authorized/paused/cancelled) — no se
-- inventa un "active" propio: MercadoPago no tiene ese estado, "authorized"
-- ES el estado de una suscripcion vigente cobrando con normalidad.
create table subscriptions (
  id                          uuid primary key default gen_random_uuid(),
  profile_id                  uuid not null references profiles(id) on delete restrict,
  plan_id                     uuid not null references plans(id) on delete restrict,
  status                      text not null default 'pending'
                                check (status in ('pending', 'authorized', 'paused', 'cancelled')),
  mercadopago_preapproval_id  text unique,
  payer_email                 citext,
  current_period_end          timestamptz,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);
create index subscriptions_profile_id_idx on subscriptions(profile_id);
create index subscriptions_plan_id_idx on subscriptions(plan_id);

create trigger plans_updated_at        before update on plans
  for each row execute function set_updated_at();
create trigger subscriptions_updated_at before update on subscriptions
  for each row execute function set_updated_at();

-- ------------------------------------------- enrollments: nueva fuente 'mercadopago'
alter table enrollments drop constraint if exists enrollments_source_check;
alter table enrollments add constraint enrollments_source_check
  check (source in ('manual_admin', 'hotmart', 'stripe', 'flow', 'mercadopago'));

-- ------------------------------------------------- RLS: deny-all explicito
alter table lesson_progress enable row level security;
alter table plans           enable row level security;
alter table subscriptions   enable row level security;
