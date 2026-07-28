# Plataforma de curso en video — Maternidad en Movimiento

Este documento explica qué se construyó en la rama `feature/curso-video`, qué cuentas y
variables de entorno tienes que configurar tú mismo (Claude Code no tiene acceso a esas
plataformas externas), y los pasos para probar el flujo completo con datos de prueba.

El diseño detallado y las decisiones de arquitectura están en
[`docs/superpowers/specs/2026-07-28-plataforma-curso-video-design.md`](docs/superpowers/specs/2026-07-28-plataforma-curso-video-design.md).
Este README es la guía práctica de "qué hacer"; ese spec es el "por qué".

## Qué se construyó

- **Landing (`/`)**: el sitio estático (`index.html`) migrado a componentes React de
  Next.js, con el mismo diseño, copy, SEO (meta tags, JSON-LD), Pixel de Meta y checkout
  de Hotmart de siempre. Sin rediseño visual todavía.
- **Autenticación (Clerk)**: `/dashboard`, `/curso/*` y `/admin` requieren sesión. La
  protección no vive en el middleware (Clerk deprecó ese patrón) sino en cada
  página/layout, lo más cerca posible del dato que protege.
- **Base de datos (Supabase)**: esquema en `supabase/schema.sql` — cursos, módulos,
  lecciones y `enrollments` (accesos). RLS activado sin políticas (deny-all): la
  autorización real vive en el código server-side, no en Postgres.
- **Video (Bunny Stream)**: cada lección se sirve con una URL firmada de 4 horas de
  vigencia, generada en el mismo Server Component que pinta el curso — no hay un
  endpoint de API separado.
- **Panel `/admin`**: otorgar/revocar acceso a mano por email, y ver la lista de
  alumnos. Protegido por el email exacto en `ADMIN_EMAIL`.
- **Pagos**: no implementados. El campo `enrollments.source` acepta `'hotmart'` (el
  checkout real que ya existe en el landing), `'manual_admin'`, `'stripe'` y `'flow'`,
  pero hoy todo acceso se otorga a mano desde `/admin`.

## 1. Cuentas que tienes que crear

### Clerk (autenticación) — [clerk.com](https://clerk.com)

1. Crea una cuenta y una aplicación nueva.
2. En el dashboard, ve a **API Keys** y copia:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
3. No necesitas configurar nada más de rutas ahí — las rutas de `/sign-in` y `/sign-up`
   ya están fijadas en `.env.example` (no son secretos, son iguales en cualquier
   entorno).

### Supabase (base de datos) — [supabase.com](https://supabase.com)

1. Crea una cuenta y un proyecto nuevo (elige una región cercana a tus alumnos).
2. En **Project Settings → API**, copia:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - la **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` (⚠️ esta clave bypasea RLS
     por completo; nunca la pongas en una variable `NEXT_PUBLIC_*` ni la expongas al
     navegador)
3. Corre el schema: abre el **SQL Editor** de Supabase y pega el contenido completo de
   [`supabase/schema.sql`](supabase/schema.sql). Ejecútalo una sola vez.

### Bunny Stream (video protegido) — [bunny.net](https://bunny.net) → producto "Stream"

1. Crea una cuenta y una **Video Library** nueva (esto es tu `BUNNY_STREAM_LIBRARY_ID`,
   visible en la URL/overview de la librería).
2. Ve a **Security → General** dentro de esa librería y activa **Token Authentication**.
   Copia la **Token Authentication Key** → `BUNNY_STREAM_TOKEN_AUTH_KEY`.
   - ⚠️ Esta clave es distinta de la "Stream API Key" de gestión que verás en la
     sección API — esa otra clave **no la usa este proyecto** (los videos se suben a
     mano desde el dashboard de Bunny, no hay endpoint de subida).

## 2. Variables de entorno en Vercel

1. En el proyecto de Vercel, ve a **Settings → Environment Variables**.
2. Copia cada línea de [`.env.example`](.env.example) con su valor real, para los
   entornos **Production**, **Preview** y **Development**:

   | Variable | De dónde sale |
   |---|---|
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk → API Keys |
   | `CLERK_SECRET_KEY` | Clerk → API Keys |
   | `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | ya viene con el valor correcto (`/sign-in`) |
   | `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | ya viene con el valor correcto (`/sign-up`) |
   | `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | ya viene con el valor correcto (`/dashboard`) |
   | `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` | ya viene con el valor correcto (`/dashboard`) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API |
   | `BUNNY_STREAM_LIBRARY_ID` | Bunny → tu librería |
   | `BUNNY_STREAM_TOKEN_AUTH_KEY` | Bunny → tu librería → Security → General |
   | `ADMIN_EMAIL` | el email con el que tú inicias sesión en Clerk |

3. Conecta el dominio `curso.maitenmovimiento.cl` al proyecto de Vercel (**Settings →
   Domains**) y actualiza el DNS donde esté registrado el dominio hoy — hasta ahora
   apuntaba a Netlify.

## 3. Probar el flujo completo con datos de prueba

### Paso 1 — Subir un video de prueba a Bunny

1. En el dashboard de Bunny, dentro de tu Video Library, botón **Upload** → sube
   cualquier video corto.
2. Una vez procesado, haz click en el video: la URL de esa página tiene el formato
   `https://dash.bunny.net/stream/<libraryId>/library/video/<videoId>`. Ese `videoId`
   (un UUID) es el que necesitas para el siguiente paso.

### Paso 2 — Crear el curso de prueba en Supabase

En el **SQL Editor** de Supabase, corre (reemplazando `<videoId>` por el UUID real del
paso anterior):

```sql
insert into courses (slug, title, description)
values ('maternidad-en-movimiento', 'Maternidad en Movimiento',
        'Programa de entrenamiento prenatal por trimestres.')
returning id;
-- copia el id que devuelve, lo necesitas abajo

insert into modules (course_id, title, order_index)
values ('<course-id-copiado-arriba>', 'Módulo 1 · Bienvenida', 1)
returning id;
-- copia este id tambien

insert into lessons (module_id, title, bunny_video_id, order_index)
values ('<module-id-copiado-arriba>', 'Lección de prueba', '<videoId>', 1);
```

### Paso 3 — Darte acceso a ti mismo

1. Corre `npm run dev`, inicia sesión con tu propio email en `/sign-in`.
2. Entra a `/admin` (solo funciona si `ADMIN_EMAIL` coincide con el email con el que
   iniciaste sesión).
3. En el formulario "Otorgar acceso", pon tu email y selecciona el curso de prueba.
4. Ve a `/dashboard` → deberías ver el curso → entra y el video debería reproducirse.

## 4. Limitaciones y pendientes técnicos conocidos

- **No hay pagos automáticos.** El checkout de Hotmart sigue funcionando en el landing
  tal cual estaba, pero no está conectado a `enrollments` — cuando llegue una venta,
  tienes que otorgar el acceso a mano desde `/admin` hasta que se construya la
  integración (Stripe, Flow, o un webhook de Hotmart).
- **Sin rate limiting.** Decisión YAGNI documentada en el spec (sección 3.6): se
  revisita si el tráfico crece o se agrega el webhook de pagos.
- **Verificación pendiente en Bunny real:** no hay confirmación pública de si un token
  vencido interrumpe la reproducción a mitad de un video ya cargado, o solo bloquea la
  carga inicial del iframe. Se asumió lo segundo (más común). Pruébalo con un video
  largo si te preocupa.
- **Reconciliación de identidad por email:** si una alumna paga con un email y se
  registra en Clerk con otro distinto, su cuenta no verá el acceso automáticamente. Hay
  que corregirlo a mano desde `/admin` (reasignar el enrollment al perfil correcto).
- **Rediseño visual:** pendiente, es un spec aparte una vez que valides que todo esto
  funciona.
- **`npm audit` reporta 12 vulnerabilidades "high".** Son todas en herramientas de
  build/lint (postcss, sharp, minimatch/brace-expansion vía eslint), no en código que
  corre en producción. `npm audit fix --force` las "arregla" degradando Next.js a la
  versión 9 — **no lo corras**. Son vulnerabilidades conocidas en el árbol de
  dependencias del día 1 de Next.js 16.2.12; se resuelven con futuros parches de Next,
  no con una acción de este proyecto.
- **Tests automáticos:** hay 22 tests (Vitest) cubriendo la lógica de autorización,
  firma de tokens de Bunny y componentes de UI — corren sin necesidad de las cuentas
  reales (`npm run test`). Lo que **no** se puede probar sin las cuentas reales:
  login real contra Clerk, las políticas RLS de Supabase contra la base real, y que un
  video de Bunny efectivamente se reproduzca. Eso queda para que lo verifiques tú
  siguiendo la sección 3 de este documento.

## Comandos útiles

```bash
npm run dev      # servidor de desarrollo
npm run build    # build de producción (falla si hay errores de tipos)
npm run test     # corre los 22 tests una vez
npm run lint     # ESLint
```
