# Plataforma de curso en video — Maternidad en Movimiento

**Fecha:** 2026-07-28
**Estado:** implementado en `feature/curso-video`. Ver "Correcciones durante la
implementación" al final de cada sección afectada — Next.js 16 y Clerk v7 son
posteriores al corte de entrenamiento, así que varias decisiones originales del spec
resultaron incorrectas contra las versiones reales instaladas y se corrigieron con
verificación directa (docs empaquetados en `node_modules`, páginas oficiales, y pruebas
en el navegador), no de memoria.

## Contexto

`curso.maitenmovimiento.cl` es hoy un sitio estático de una sola página (`index.html`)
desplegado en Netlify, que vende el programa prenatal "Maternidad en Movimiento" de
Maite Arestizabal a USD 18.87 en modalidad de suscripción mensual.

Este spec cubre la conversión del sitio a Next.js y la construcción de la zona privada
de alumnos: autenticación, base de datos, entrega protegida de video, páginas de curso y
panel mínimo de administración.

### Fuera de alcance (specs posteriores)

- **Rediseño visual del landing.** La página pública se porta a componentes React
  conservando el diseño, la copy, los meta tags y el schema.org actuales. La nueva
  dirección estética se define en un spec aparte, una vez que la base técnica funcione.
- **Pagos.** No se integra Stripe ni Flow. El acceso se otorga a mano desde `/admin`.
  El modelo de datos deja el terreno preparado (ver sección 2).
- **Progreso del alumno.** No se registra en qué lección va cada persona. Es la
  primera funcionalidad candidata para después del lanzamiento; se omite ahora de forma
  deliberada, no por descuido.

---

## 1. Arquitectura general

| Pieza | Decisión |
|---|---|
| Framework | Next.js (App Router) + TypeScript, reemplazando el sitio estático en la misma carpeta y repo |
| Hosting | Vercel; se migra el dominio `curso.maitenmovimiento.cl` desde Netlify |
| Landing `/` | HTML actual portado a componentes React, sin cambios visuales |
| Autenticación | Clerk. Protegidas: `/dashboard/*`, `/curso/*`, `/admin`. Públicas: `/`, `/sign-in`, `/sign-up` |
| Base de datos | Supabase Postgres, acceso exclusivamente server-side |
| Video | Bunny Stream, servido mediante URLs firmadas de vida corta (4h) generadas server-side dentro del propio Server Component de `/curso/[slug]` — sin endpoint API dedicado (ver sección 3.1) |
| Catálogo | Un solo curso activo; el esquema admite varios sin cambios estructurales |
| Admin | Puerta simple por variable de entorno `ADMIN_EMAIL`, sin tabla de roles |

Todo el trabajo ocurre en la rama `feature/curso-video`, con commits por bloque funcional.

### Correcciones durante la implementación

- **"Rutas protegidas" no significa middleware.** El plan original asumía proteger
  `/dashboard/*`, `/curso/*` y `/admin` centralizadamente en el middleware de Clerk.
  Next.js 16 renombró `middleware.ts` a `proxy.ts` (mismo propósito), y Clerk
  **deprecó** `createRouteMatcher()`/proteger rutas ahí — su guía actual pide checks
  "resource-based": cada layout/page verifica `auth()` por su cuenta, lo más cerca
  posible del dato que protege (`requireIdentity()` en cada página de alumno,
  `isCurrentUserAdmin()` en `/admin`). `src/proxy.ts` solo habilita el contexto de auth
  en cada request; no bloquea nada por sí mismo.
- **Un layout no protege a su page hija de forma confiable.** Next puede ejecutar el
  data-fetching de una page en paralelo con el de su layout padre — se confirmó en
  vivo: `/admin` devolvía el 404 correcto, pero el log del servidor mostraba que
  `AdminPage` había llegado a llamar a Supabase antes de que el layout resolviera. Por
  eso `isCurrentUserAdmin()` se repite al inicio de `app/admin/page.tsx`, no solo en su
  layout — el mismo principio que ya aplicaba a los Server Actions (sección 5.4).
- **`auth().redirectToSignIn()` no usa nuestras páginas por defecto.** Sin
  `NEXT_PUBLIC_CLERK_SIGN_IN_URL`/`SIGN_UP_URL`/`AFTER_SIGN_IN_URL`/`AFTER_SIGN_UP_URL`
  configuradas, redirige al portal alojado de Clerk (`*.accounts.dev`) en vez de a
  `/sign-in` y `/sign-up`. Ese helper solo puede resolver esas rutas vía variables de
  entorno — no hay prop equivalente en `ClerkProvider` para el lado servidor. Se
  agregaron a `.env.example` con sus valores reales (no son secretos).

---

## 2. Modelo de datos (Supabase)

### 2.1 Decisiones de fondo

Tres correcciones respecto del borrador inicial, cada una motivada por un defecto concreto.

**a) El acceso no es un booleano, porque el producto es una suscripción.**

El borrador usaba `enrollments.has_access boolean`. Un booleano no puede expresar "tiene
acceso hasta el 15 de agosto", que es exactamente lo que necesita un producto cobrado mes
a mes. Cuando se conecte la pasarela de pago, no habría forma de revocar por impago sin un
proceso externo, ni registro de hasta cuándo pagó cada persona.

Se reemplaza por dos columnas: `status` (`active` / `revoked`) y `access_expires_at`
(nullable; `NULL` significa acceso sin vencimiento). El acceso efectivo se deriva de ambas
mediante la función `has_course_access()`, que es el único lugar donde vive esa regla.

**b) La identidad del alumno vive en `profiles`, no en un `clerk_user_id` suelto.**

El flujo real es: alguien transfiere el dinero y el admin le habilita el acceso a mano. En
ese momento el admin conoce el **email**, no el `clerk_user_id` — que ni siquiera existe si
la persona todavía no se registró en Clerk. Con el modelo anterior, el panel de admin
simplemente no podía otorgar ese acceso, y la lista de alumnos habría mostrado
identificadores opacos (`user_2abc…`).

Se introduce `profiles`, con `email` como clave duradera y `clerk_user_id` nullable. El
admin puede crear un perfil "en la sombra" para un email que aún no se registró; en el
primer inicio de sesión, la aplicación reconcilia el perfil existente y le adjunta el
`clerk_user_id`. `enrollments` apunta a `profiles`, con una sola clave foránea.

**c) La autorización es server-side; RLS es defensa en profundidad, no el mecanismo primario.**

El borrador se contradecía: afirmaba que RLS hacía cumplir el acceso, pero también que el
cliente server usaba la service-role key — que **bypassa RLS por completo**. Del lado
navegador, las políticas de Supabase se evalúan contra `auth.jwt()`, que con Clerk sólo
trae el `sub` correcto si se configura Clerk como third-party auth provider y el cliente
envía el token en cada request. Nada de eso estaba especificado.

Resolución: **el navegador nunca consulta Supabase directamente.** Todas las lecturas
ocurren en Server Components y Route Handlers con la service-role key, y la autorización se
verifica en código. RLS se activa en todas las tablas **sin políticas**, lo que produce un
deny-all para `anon` y `authenticated`: si la anon key se filtrara alguna vez, no se puede
leer nada. Esto además elimina la necesidad de integrar Clerk con Supabase Auth.

Si en el futuro se quisieran consultas directas desde el navegador, se agrega la
integración de third-party auth y políticas reales. No ahora.

**d) Se elimina `is_preview`.**

Ninguna lección se reproduce sin acceso, así que ninguna lógica leería esa columna.
Agregarla más adelante es una migración de una línea.

### 2.2 Esquema

Vive en `supabase/schema.sql`.

```sql
create extension if not exists "pgcrypto";  -- gen_random_uuid()
create extension if not exists "citext";    -- emails case-insensitive

-- Timestamp de actualización, compartido por todas las tablas
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
-- clerk_user_id es NULL mientras la persona no se haya registrado en Clerk.
-- Permite otorgar acceso por email antes del primer login.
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
  slug        text not null unique,          -- clave de la ruta /curso/[slug]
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
-- duration_seconds duplica un dato que vive en Bunny. Es denormalización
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
-- on delete restrict: borrar un curso no debe destruir el registro de quién pagó.
create table enrollments (
  id                uuid primary key default gen_random_uuid(),
  profile_id        uuid not null references profiles(id) on delete restrict,
  course_id         uuid not null references courses(id) on delete restrict,
  status            text not null default 'active'
                      check (status in ('active', 'revoked')),
  access_expires_at timestamptz,             -- NULL = sin vencimiento
  source            text not null default 'manual_admin'
                      check (source in ('manual_admin', 'stripe', 'flow')),
  granted_by        text,                    -- email del admin que lo otorgó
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

-- ------------------------------------------------- regla única de acceso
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

-- ------------------------------------------------- RLS: deny-all explícito
-- Sin políticas, anon y authenticated no leen nada. service_role bypassa.
alter table profiles    enable row level security;
alter table courses     enable row level security;
alter table modules     enable row level security;
alter table lessons     enable row level security;
alter table enrollments enable row level security;
```

Las restricciones `unique … deferrable initially immediate` sobre `order_index` permiten
reordenar lecciones dentro de una transacción con `set constraints all deferred`, sin que
falle el paso intermedio en que dos filas comparten índice.

### 2.3 Reconciliación de identidad

En cada request autenticado, antes de cualquier consulta, se ejecuta `ensureProfile()`:

1. Buscar perfil por `clerk_user_id`. Si existe, refrescar `email` y `full_name` y terminar.
2. Si no, buscar por el email primario de Clerk. Si existe (perfil en la sombra creado por
   el admin), adjuntarle el `clerk_user_id`.
3. Si tampoco, insertar un perfil nuevo.

Las restricciones `unique` sobre `clerk_user_id` y `email` protegen contra requests
concurrentes; los pasos 2 y 3 usan `on conflict` para resolver la carrera sin error.

**Limitación conocida:** si una alumna paga con un email y luego se registra en Clerk con
otro distinto, la reconciliación no los vincula y verá su cuenta sin acceso. El admin puede
corregirlo reapuntando el enrollment desde `/admin`. Conviene que el mensaje de "no tienes
acceso" mencione esta posibilidad y ofrezca contacto.

### 2.4 Clientes de Supabase

Un único cliente, en `lib/supabase/server.ts`, construido con `SUPABASE_SERVICE_ROLE_KEY` y
utilizable sólo desde Server Components, Server Actions y Route Handlers. No se crea cliente
de navegador en esta versión.

---

## 3. Entrega de video (Bunny Stream)

### 3.0 Correcciones a las credenciales asumidas originalmente

La investigación de la documentación oficial de Bunny reveló dos cosas que el prompt
original asumía mal:

- **Firmar URLs del embed requiere una credencial distinta a la API de gestión.** El
  `BUNNY_STREAM_API_KEY` (Stream API key, para crear/listar videos por HTTP) no sirve para
  esto. La firma usa la **Token Authentication Key**, que se activa y copia desde el
  dashboard de Bunny en *Stream → librería → Security → General*
  ([docs.bunny.net/stream/token-authentication](https://docs.bunny.net/stream/token-authentication)).
  El algoritmo, documentado explícitamente:

  ```
  token = SHA256_HEX(token_security_key + video_id + expiration)
  url   = https://iframe.mediadelivery.net/embed/{libraryId}/{videoId}?token={token}&expires={expiration}
  ```

- **La API de gestión de Bunny no la usa el código en absoluto.** Los videos se suben a
  mano desde el dashboard de Bunny (no se construye un endpoint de subida). Por lo tanto
  `BUNNY_STREAM_API_KEY` y `BUNNY_STREAM_CDN_HOSTNAME` sobran para este alcance y se
  eliminan del `.env.example`. Las variables reales que usa el código son
  `BUNNY_STREAM_LIBRARY_ID` y `BUNNY_STREAM_TOKEN_AUTH_KEY`.

### 3.1 Arquitectura: sin endpoint API separado

Se descarta el `/api/video/[lessonId]` del prompt original. El Server Component de
`/curso/[slug]` ya necesita, para pintar el menú lateral, resolver qué lecciones puede
reproducir el usuario. Ese mismo cálculo —hecho server-side con la service-role key— genera
directamente la URL firmada de la lección seleccionada y la pasa como prop a
`<VideoPlayer>`. No existe ninguna otra ruta:

- Un usuario sin sesión no llega aquí (bloqueado por middleware de Clerk).
- Un usuario logueado pero sin acceso ve la estructura del curso (títulos de módulos y
  lecciones), pero para la lección seleccionada el Server Component simplemente no genera
  `embedUrl` — pinta un estado "bloqueado" sin importar qué `lessonId` traiga la URL, porque
  la decisión se toma en el servidor contra el `profile_id` real de la sesión, no contra el
  parámetro que envía el cliente.
- No hay autorización duplicada entre "endpoint" y "página": hay un único helper,
  `resolveLessonForViewer`, usado desde el único lugar que lo necesita.

La única ventaja real de un endpoint aparte sería refrescar el token sin recargar la página
si alguien deja la pestaña abierta más tiempo del que dura el token. Se mitiga fijando la
expiración bastante por encima de la duración real de una lección (el landing actual
publicita rutinas de ~20 min): **4 horas** en vez de la 1 hora sugerida originalmente. Si
más adelante se necesita refresco silencioso (p. ej. contenido de formato largo), se agrega
el endpoint entonces — no antes.

### 3.2 `resolveLessonForViewer(clerkUserId, lessonId)`

```
1. profile = ensureProfile(clerkUserId)                      -- sección 2.3
2. lesson  = SELECT lessons.*, modules.course_id
             FROM lessons JOIN modules ON modules.id = lessons.module_id
             WHERE lessons.id = lessonId
   -> si no existe: { kind: 'not_found' }
3. access  = has_course_access(profile.clerk_user_id, lesson.course_id)   -- función SQL, sección 2.2
   -> si !access: { kind: 'locked' }
4. expiration = nowUnix() + 14400                            -- 4 horas
   token     = sha256hex(BUNNY_STREAM_TOKEN_AUTH_KEY + lesson.bunny_video_id + expiration)
   embedUrl  = `https://iframe.mediadelivery.net/embed/${BUNNY_STREAM_LIBRARY_ID}/${lesson.bunny_video_id}?token=${token}&expires=${expiration}`
   -> { kind: 'ok', embedUrl }
```

### 3.3 Precisión sobre "el video_id nunca se expone"

El modelo de seguridad de Bunny **no oculta el `video_id`**: una vez que el iframe se
renderiza, el ID es visible en el DOM (`view-source`). Lo que esta arquitectura garantiza es
que ese ID nunca se entrega junto a un token válido hasta que `resolveLessonForViewer`
confirma el acceso, y ese token deja de servir a las 4 horas. Documentarlo así evita
prometer una propiedad ("el ID nunca se expone") que Bunny no ofrece.

### 3.4 `VideoPlayer`

Client component puro: recibe `embedUrl: string` y renderiza el `<iframe>`. Sin fetch
propio, sin manejo de 401/403 — esos estados ya se resolvieron en el servidor antes de
decidir si este componente se monta o no.

### 3.5 Riesgo documentado, no resuelto por falta de información pública

La documentación de Bunny no especifica si, tras cargar el iframe, los segmentos HLS
internos se siguen validando contra el token después de que expira, o si sólo se valida la
carga inicial. Se asume lo segundo (más común en este tipo de sistemas), pero queda como
**pendiente de verificación manual** al probar el primer video real, no como hecho
confirmado.

### 3.6 Rate limiting — riesgo aceptado explícitamente

Las reglas de seguridad del proyecto piden rate limiting en todo endpoint. Se decide **no
agregarlo en el MVP**: no hay endpoint público de video (ver 3.1), el sitio es de bajo
volumen (un curso, alumnos conocidos), y Clerk ya mitiga fuerza bruta de login. Esta es una
decisión YAGNI explícita, no un olvido — se revisita si el tráfico o la superficie de
endpoints crece (p. ej. al agregar el webhook de pagos).

## 4. Páginas de la zona de alumno

### 4.1 Layout compartido

`app/(student)/layout.tsx` envuelve `/dashboard` y `/curso/*`. Reutiliza el header del sitio
actual (logo, tipografía, paleta existentes — nada nuevo visualmente, según lo acordado en
"fuera de alcance"), con `<UserButton>` de Clerk reemplazando el CTA de compra en esta zona.

### 4.2 `/dashboard`

Server Component. Consulta los `enrollments` activos del `profile` actual (join con
`courses`) y lista cada curso con acceso como tarjeta enlazando a `/curso/[slug]`. Sin
ningún enrollment, muestra un estado vacío con CTA hacia la landing (`/`) — no hacia un
checkout que todavía no existe.

### 4.3 `/curso/[slug]`

Server Component:

1. Resuelve `course` por slug — `notFound()` si no existe.
2. Trae `modules` + `lessons` ordenados por `order_index`.
3. Calcula `access = has_course_access(profile.clerk_user_id, course.id)` **una sola vez**
   para toda la página (no por lección — con un solo curso, el acceso es binario a nivel
   curso).
4. Sidebar: lista siempre todos los módulos y lecciones (ningún título se oculta, según tu
   decisión). Cada lección bloqueada se ve atenuada con ícono de candado y **es texto, no
   un link** — no hay nada que interceptar del lado cliente porque no existe una URL que
   apunte a una lección bloqueada.
5. Lección seleccionada (`searchParams.leccion`, o la primera del curso por defecto):
   - si `access`: se llama `resolveLessonForViewer` (sección 3.2) y se renderiza
     `<VideoPlayer embedUrl={...}>`.
   - si no: panel "Comprá el curso para ver esta lección" — sólo texto y un contacto
     (mailto/WhatsApp) para pago manual, sin componente de checkout todavía.

### 4.4 Alumno logueado sin ningún acceso

Como no existe `is_preview`, un alumno sin `enrollment` que visita `/curso/[slug]` ve el
curso completo bloqueado. Es intencional (nada se reproduce gratis), pero el texto de
bloqueo debe explicar cómo comprar — es el único punto de conversión que le queda a alguien
que llegó logueado sin haber pagado.

## 5. Panel de administración

### 5.1 Puerta de acceso

`app/admin/layout.tsx` (Server Component): lee `auth()` de Clerk, obtiene
`primaryEmailAddress` del usuario vía `currentUser()`, y compara contra
`process.env.ADMIN_EMAIL`. Si no coincide, `notFound()` — no un redirect a `/dashboard` ni
un 403 explícito, para no confirmarle a un alumno curioso que la ruta existe.

### 5.2 Capacidades (Server Actions, sin API routes)

Se agrega una capacidad más allá de lo pedido originalmente ("dar de alta" y "ver lista"):
**revocar/reactivar** un enrollment existente. Es el mismo formulario y la misma tabla —
sin revocar, un error de tipeo en el email al otorgar acceso no tendría forma de corregirse
desde la UI, y sería un callejón sin salida para una funcionalidad que ya está a medio
camino. No es scope creep: opera sobre el mismo objeto (`enrollments`) con el campo
`status` que ya existía en el esquema.

```
grantAccess(email, courseId, accessExpiresAt?)
  1. validar formato de email (zod) y que courseId exista
  2. profile = upsert profiles (email) — reutiliza ensureProfile() en modo "crear si falta"
  3. upsert enrollments (profile_id, course_id)
     on conflict (profile_id, course_id) do update
       set status = 'active', access_expires_at = ..., granted_by = admin.email
  4. revalidatePath('/admin')

revokeAccess(enrollmentId)
  1. update enrollments set status = 'revoked' where id = enrollmentId
  2. revalidatePath('/admin')
```

Ambas son Server Actions invocadas desde formularios de React (`<form action={grantAccess}>`),
no fetch a un endpoint — coherente con la decisión de sección 3 de minimizar superficie de
API pública.

### 5.3 Listado

Tabla server-rendered: `email`, `nombre`, `curso`, `status`, `access_expires_at`,
`granted_by`, `created_at`, y un botón de revocar/reactivar por fila. Con un solo curso
activo no hace falta filtro por curso; se agrega si el catálogo crece.

### 5.4 Errores del admin

Los Server Actions devuelven `{ ok: false, message }` en validaciones fallidas (email
inválido, curso inexistente) — nunca dejan escapar el error crudo de Postgres hacia la UI
(cumple la regla de "los mensajes de error no filtran datos sensibles"). El detalle real se
loguea server-side con `console.error` incluyendo el email y la acción intentada.

## 6. Manejo de errores y pruebas

### 6.1 Manejo de errores — convenciones transversales

- **Nunca se lanza una excepción hacia una página para un estado esperado.** `not_found` y
  `locked` (sección 3.2) son valores de retorno, no throws — el Server Component decide qué
  pintar en cada caso. Las excepciones reales (fallo de red a Supabase, etc.) sí se dejan
  propagar hacia los `error.tsx` boundary de Next.js de cada segmento
  (`app/(student)/error.tsx`, `app/admin/error.tsx`), que muestran un mensaje genérico y
  loguean el detalle server-side.
- **`not-found.tsx`** por segmento para `course`/`lesson` inexistentes vía `notFound()`.
- **Validación en el borde:** todo input de formulario (admin) se valida con `zod` antes de
  tocar Supabase; nunca se confía en `FormData` sin parsear.
- **Rate limiting:** riesgo aceptado explícitamente, ver sección 3.6.

### 6.2 Estrategia de pruebas — qué puede correr sin cuentas reales, y qué no

Restricción real de este proyecto: Clerk, Supabase y Bunny Stream necesitan cuentas que
sólo el usuario puede crear (ver README-CURSO.md). Prometer que *todo* el flujo E2E corre
en este entorno sería falso. La estrategia separa lo que sí puedo verificar de forma
autónoma de lo que requiere que el usuario provea credenciales:

**Corre sin credenciales externas (Vitest, con mocks/fakes):**
- `resolveLessonForViewer`: los tres casos (`ok` / `locked` / `not_found`) contra un cliente
  Supabase fake, incluyendo el caso "curso existe pero el enrollment está `revoked`" y
  "existe pero `access_expires_at` ya pasó".
- Construcción del token: `SHA256_HEX(key + videoId + expiration)` contra un vector
  autocomputado con `node:crypto` en el propio test (no contra el ejemplo trabajado de
  la documentación de Bunny — un intento previo de citarlo resultó tener una clave de
  ejemplo no verificable, aparentemente introducida por el resumen automático de una
  herramienta de fetch, no por la documentación real; se descartó como fuente de
  verdad). El test protege el orden de concatenación y la longitud del hash, que sí se
  verificaron contra el texto crudo de la página oficial (sección 3.0).
- `ensureProfile`: los tres caminos de reconciliación (existe por `clerk_user_id`, existe
  sólo por `email`, no existe ninguno) contra un fake que simula las respuestas de
  Postgres, incluyendo la carrera resuelta por `on conflict`.
- `grantAccess` / `revokeAccess`: validación de input (zod) y forma del `{ok, message}` de
  retorno, con el cliente Supabase mockeado.
- Componentes: `VideoPlayer` renderiza el iframe con el `embedUrl` recibido; el estado
  "lección bloqueada" renderiza candado y ningún `<iframe>`.
- Build, lint y `tsc --noEmit` en cada bloque funcional, antes de marcarlo como terminado
  (regla de hooks del proyecto).

**Requiere que el usuario haya creado las cuentas y cargado las variables de entorno reales
(documentado como pendiente en README-CURSO.md, no ejecutado por mí):**
- E2E real contra Clerk (login real), Supabase (política RLS deny-all validada contra la
  base real) y Bunny (que el iframe efectivamente reproduzca un video subido a mano).
- La verificación de la sección 3.5 (si el token HLS se re-valida a mitad de reproducción)
  sólo se puede confirmar con un video y una librería reales.

Esta división se declara explícitamente en vez de reportar "tests pasando" de forma
engañosa cuando en realidad sólo corrió la porción mockeable.
