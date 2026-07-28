-- Esquema de la plataforma de curso en video (Maternidad en Movimiento).
-- Ver docs/superpowers/specs/2026-07-28-plataforma-curso-video-design.md, seccion 2.

create extension if not exists "pgcrypto"; -- gen_random_uuid()
create extension if not exists "citext";   -- emails case-insensitive

-- Timestamp de actualizacion, compartido por todas las tablas
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
-- clerk_user_id es NULL mientras la persona no se haya registrado en Clerk.
-- Permite otorgar acceso por email antes del primer login (ver ensureProfile()).
create table profiles (
  id            uuid primary key default gen_random_uuid(),
  clerk_user_id text unique,
  email         citext not null unique,
  full_name     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------- courses
create table courses (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique, -- clave de la ruta /curso/[slug]
  title       text not null,
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- modules
create table modules (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references courses(id) on delete cascade,
  title       text not null,
  order_index integer not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (course_id, order_index) deferrable initially immediate
);

-- ---------------------------------------------------------------- lessons
-- duration_seconds duplica un dato que vive en Bunny. Es denormalizacion
-- deliberada para pintar el listado sin llamar a su API; puede quedar stale.
create table lessons (
  id               uuid primary key default gen_random_uuid(),
  module_id        uuid not null references modules(id) on delete cascade,
  title            text not null,
  bunny_video_id   text not null,
  duration_seconds integer,
  order_index      integer not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (module_id, order_index) deferrable initially immediate
);

-- ---------------------------------------------------------------- enrollments
-- on delete restrict: borrar un curso no debe destruir el registro de quien pago.
-- source incluye 'hotmart' porque es el procesador real ya en uso en el landing
-- actual; no implica que exista un webhook de Hotmart todavia (ver spec, fuera de alcance).
create table enrollments (
  id                uuid primary key default gen_random_uuid(),
  profile_id        uuid not null references profiles(id) on delete restrict,
  course_id         uuid not null references courses(id) on delete restrict,
  status            text not null default 'active'
                      check (status in ('active', 'revoked')),
  access_expires_at timestamptz, -- NULL = sin vencimiento
  source            text not null default 'manual_admin'
                      check (source in ('manual_admin', 'hotmart', 'stripe', 'flow')),
  granted_by        text, -- email del admin que lo otorgo
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (profile_id, course_id)
);

create trigger profiles_updated_at    before update on profiles
  for each row execute function set_updated_at();
create trigger courses_updated_at     before update on courses
  for each row execute function set_updated_at();
create trigger modules_updated_at     before update on modules
  for each row execute function set_updated_at();
create trigger lessons_updated_at     before update on lessons
  for each row execute function set_updated_at();
create trigger enrollments_updated_at before update on enrollments
  for each row execute function set_updated_at();

-- ------------------------------------------------- regla unica de acceso
create or replace function has_course_access(p_clerk_user_id text, p_course_id uuid)
returns boolean language sql stable as $$
  select exists (
    select 1
    from enrollments e
    join profiles p on p.id = e.profile_id
    where p.clerk_user_id = p_clerk_user_id
      and e.course_id     = p_course_id
      and e.status        = 'active'
      and (e.access_expires_at is null or e.access_expires_at > now())
  );
$$;

-- ------------------------------------------------- RLS: deny-all explicito
-- Sin politicas, anon y authenticated no leen nada. service_role bypassa
-- (por eso la autorizacion real vive en codigo server-side, no aqui).
alter table profiles    enable row level security;
alter table courses     enable row level security;
alter table modules     enable row level security;
alter table lessons     enable row level security;
alter table enrollments enable row level security;
