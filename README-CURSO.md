# Plataforma de curso en video — Maternidad en Movimiento

Este documento explica qué se construyó en la rama `feature/curso-video`, qué cuentas y
variables de entorno tienes que configurar tú mismo (Claude Code no tiene acceso a esas
plataformas externas), y los pasos para probar el flujo completo con datos de prueba.

El diseño y las decisiones de arquitectura están repartidos en tres specs, en orden
cronológico:

1. [`2026-07-28-plataforma-curso-video-design.md`](docs/superpowers/specs/2026-07-28-plataforma-curso-video-design.md)
   — la base: auth, base de datos, entrega de video, panel mínimo de accesos.
2. [`2026-08-06-panel-contenido-diseno-pagos.md`](docs/superpowers/specs/2026-08-06-panel-contenido-diseno-pagos.md)
   — panel de contenido (subir video desde la web), progreso de alumno, rediseño de la
   zona de alumno, y planes/suscripciones con MercadoPago.
3. [`2026-08-06-plan-de-pruebas-funcionales.md`](docs/superpowers/specs/2026-08-06-plan-de-pruebas-funcionales.md)
   — qué está probado automáticamente y qué falta probar con tus propias cuentas, con
   checklists paso a paso.

Este README es la guía práctica de "qué hacer"; esos specs son el "por qué".

## Qué se construyó

- **Landing (`/`)**: el sitio estático migrado a componentes React de Next.js, mismo
  diseño/copy/SEO/Pixel/checkout de Hotmart de siempre.
- **Autenticación (Clerk)**: `/dashboard`, `/curso/*`, `/admin/*` y `/planes` (para
  suscribirse) requieren sesión. Verificación "resource-based" en cada página, no en
  middleware — y ahora exige que el email esté **verificado** en Clerk, no solo presente.
- **Panel de contenido (`/admin/contenido`)**: crear cursos y módulos, y **subir video
  directo desde el navegador** — arrastras el archivo, se sube directo a Bunny (protocolo
  TUS, sin pasar por el servidor), y la lección queda creada. Ya no hace falta tocar el
  dashboard de Bunny ni el SQL Editor de Supabase para cargar contenido nuevo.
- **Progreso de alumno**: botón "Marcar como completada" por lección, con barra de
  progreso en el dashboard y checkmarks en el sidebar del curso. Es manual — no hay forma
  de confirmar reproducción real sin un webhook de Bunny que no existe a este nivel.
- **Planes y pagos (`/admin/planes`, `/planes`)**: crear planes de pago único o recurrente
  (mensual/anual/personalizado) que desbloquean un curso, cobrados vía **MercadoPago**. El
  checkout de Hotmart sigue activo en paralelo, sin tocarse — MercadoPago es un canal nuevo.
  Sin la cuenta de MercadoPago configurada, `/planes` muestra "Próximamente" en vez de un
  botón roto.
- **Base de datos (Supabase)**: `supabase/schema.sql` (base) +
  `supabase/migrations/0002_progreso_planes_suscripciones.sql` (progreso, planes,
  suscripciones). RLS deny-all — la autorización real vive en el código server-side.
- **Video (Bunny Stream)**: cada lección se sirve con una URL firmada de 4 horas, generada
  en el Server Component de `/curso/[slug]`. La subida usa una credencial distinta
  (`BUNNY_STREAM_API_KEY`) que firma autorizaciones de subida de un solo uso.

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
3. Corre el schema base: abre el **SQL Editor** de Supabase y pega el contenido completo
   de [`supabase/schema.sql`](supabase/schema.sql). Ejecútalo una sola vez.
4. Corre la migración de contenido/planes: pega y ejecuta
   [`supabase/migrations/0002_progreso_planes_suscripciones.sql`](supabase/migrations/0002_progreso_planes_suscripciones.sql)
   — igual que el paso anterior, una sola vez.

### Bunny Stream (video protegido) — [bunny.net](https://bunny.net) → producto "Stream"

1. Crea una cuenta y una **Video Library** nueva (esto es tu `BUNNY_STREAM_LIBRARY_ID`,
   visible en la URL/overview de la librería).
2. Ve a **Security → General** dentro de esa librería y activa **Token Authentication**.
   Copia la **Token Authentication Key** → `BUNNY_STREAM_TOKEN_AUTH_KEY`. Firma la
   *reproducción*.
3. Dentro de la misma librería, ve a la pestaña **API** y copia la **API Key** →
   `BUNNY_STREAM_API_KEY`. Firma la *subida* de video desde `/admin/contenido` (distinta
   clave, distinto propósito — no las mezcles).

### MercadoPago (opcional — solo si quieres cobrar planes recurrentes)

1. Crea una cuenta en [mercadopago.com](https://www.mercadopago.com) y activa
   **Tus integraciones**.
2. Copia el **Access Token** → `MERCADOPAGO_ACCESS_TOKEN`.
3. Configura un webhook apuntando a
   `https://curso.maitenmovimiento.cl/api/webhooks/mercadopago` y copia la **firma
   secreta** → `MERCADOPAGO_WEBHOOK_SECRET`.
4. Mientras no completes esto, el sitio funciona igual — `/planes` simplemente muestra
   "Próximamente".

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
   | `BUNNY_STREAM_API_KEY` | Bunny → tu librería → pestaña API |
   | `NEXT_PUBLIC_SITE_URL` | `https://curso.maitenmovimiento.cl` |
   | `MERCADOPAGO_ACCESS_TOKEN` | Opcional — MercadoPago → Tus integraciones |
   | `MERCADOPAGO_WEBHOOK_SECRET` | Opcional — MercadoPago → Webhooks |
   | `ADMIN_EMAIL` | el email con el que tú inicias sesión en Clerk |

3. Conecta el dominio `curso.maitenmovimiento.cl` al proyecto de Vercel (**Settings →
   Domains**) y actualiza el DNS donde esté registrado el dominio hoy — hasta ahora
   apuntaba a Netlify.

## 3. Probar el flujo completo con datos de prueba

Con el panel de contenido nuevo, esto ya no requiere tocar Bunny ni Supabase a mano:

1. Corre `npm run dev`, inicia sesión con el email de `ADMIN_EMAIL` en `/sign-in`.
2. Entra a `/admin/contenido` → **Nuevo curso** (título + slug).
3. Dentro del curso, **+ Agregar módulo**.
4. Dentro del módulo, ponle un título a la lección y arrastra un video corto (o haz clic
   para elegirlo) → espera a que diga "✓ Lección creada".
5. Ve a `/admin` (Accesos) → otórgate acceso a ti mismo al curso recién creado.
6. Ve a `/dashboard` → deberías ver el curso → entra y el video debería reproducirse.
7. Marca la lección como completada → la barra de progreso debería llegar a 100%.

El checklist completo (incluyendo planes/MercadoPago) está en
[`2026-08-06-plan-de-pruebas-funcionales.md`](docs/superpowers/specs/2026-08-06-plan-de-pruebas-funcionales.md).

## 4. Limitaciones y pendientes técnicos conocidos

- **No hay pagos automáticos de Hotmart.** El checkout de Hotmart sigue funcionando en el
  landing tal cual estaba, pero no está conectado a `enrollments` — cuando llegue una
  venta por Hotmart, otorgas el acceso a mano desde `/admin`. MercadoPago (nuevo, opcional)
  sí automatiza esto para los planes que crees ahí.
- **Progreso manual.** No hay confirmación real de reproducción — la alumna marca la
  lección como vista a mano. Limitación de plataforma (Bunny no expone ese webhook a este
  nivel), documentada a propósito.
- **Sin rate limiting.** Decisión YAGNI documentada en el spec original (sección 3.6).
- **Verificación pendiente en Bunny real:** no hay confirmación pública de si un token
  vencido interrumpe la reproducción a mitad de un video ya cargado. Se asumió que no
  (más común). Pruébalo con un video largo si te preocupa.
- **`npm audit` reporta vulnerabilidades "high" en herramientas de build/lint** (postcss,
  sharp, minimatch/brace-expansion vía eslint), no en código que corre en producción.
  **No corras** `npm audit fix --force` — degrada Next.js a una versión vieja.

## 5. Tests automáticos

107 tests (Vitest), 100% pasando, sin necesidad de cuentas reales:

```bash
npm run test
```

Cubren autorización, firma de tokens de Bunny (reproducción y subida), identidad de
MercadoPago, validación de todas las Server Actions nuevas, y los componentes de UI del
panel de contenido y planes. El detalle de qué cubre cada archivo, y qué queda pendiente de
probar con cuentas reales (login real, un pago real de MercadoPago), está en
[`2026-08-06-plan-de-pruebas-funcionales.md`](docs/superpowers/specs/2026-08-06-plan-de-pruebas-funcionales.md).

## Comandos útiles

```bash
npm run dev      # servidor de desarrollo
npm run build    # build de producción (falla si hay errores de tipos)
npm run test     # corre los 107 tests una vez
npm run lint     # ESLint
```
