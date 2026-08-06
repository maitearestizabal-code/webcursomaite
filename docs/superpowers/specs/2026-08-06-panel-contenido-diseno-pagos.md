# Panel de contenido, progreso, diseño de zona de alumno y planes MercadoPago

**Fecha:** 2026-08-06
**Estado:** implementado en `feature/curso-video`, sobre la base del spec
[2026-07-28-plataforma-curso-video-design.md](2026-07-28-plataforma-curso-video-design.md). Este
documento cubre las tres cosas que ese spec original marcó explícitamente como "fuera de
alcance (specs posteriores)": progreso del alumno, rediseño visual de la zona de alumno, y
pagos — más el panel de administración de contenido que no existía todavía (subir video
seguía siendo 100% manual).

## Contexto

Hasta ahora, cargar un curso nuevo requería: subir el video a mano en el dashboard de
Bunny, copiar su UUID, y pegar inserts SQL en el SQL Editor de Supabase. Otorgar acceso a
una alumna que paga por Hotmart también era 100% manual desde `/admin`. No había ninguna
forma de cobrar planes recurrentes o personalizados, ni de ver en qué lección iba cada
alumna.

## 1. Panel de contenido (`/admin/contenido`)

### 1.1 Subida de video: TUS resumible, no un proxy por nuestro servidor

Se descartó subir el archivo a través de una Route Handler propia (browser → nuestro
servidor → Bunny) porque las funciones serverless de Vercel tienen un límite de duración
que un video real (cientos de MB, varios minutos de subida) superaría con facilidad. En su
lugar se usa el protocolo TUS que ofrece Bunny Stream
([docs.bunny.net/stream/tus-resumable-uploads](https://bunny.net/docs/stream/tus-resumable-uploads)):

1. El servidor crea el objeto de video en Bunny (`POST /library/{id}/videos`, usando
   `BUNNY_STREAM_API_KEY`) y firma una autorización de subida:
   `SHA256_HEX(library_id + api_key + expiration_time + video_id)`.
2. El navegador sube el archivo **directo** a `https://video.bunnycdn.com/tusupload` con
   `tus-js-client`, usando esa autorización — la API key real nunca llega al navegador.
3. Al terminar, el cliente llama `createLessonAction` con el `bunny_video_id` ya conocido
   para crear la fila en Supabase.

Esto revierte una decisión del spec original (sección 3.0), que descartaba
`BUNNY_STREAM_API_KEY` "porque los videos se suben a mano". Ahora sí se usa — ver
`.env.example` para la ubicación exacta de esa clave en el dashboard de Bunny (distinta de
`BUNNY_STREAM_TOKEN_AUTH_KEY`, que sigue firmando solo la reproducción).

### 1.2 CRUD de cursos/módulos/lecciones

`course-repo.ts` gana `createCourse`, `createModule`, `createLesson`, `deleteLesson`,
`deleteModule`, `nextModuleOrderIndex`, `nextLessonOrderIndex`. El orden se calcula como
`max(order_index) + 1` (no `count + 1`) para no chocar con el `unique(..., order_index)`
del schema si se borró algo en el medio.

Todas las Server Actions de `content-actions.ts` re-verifican `assertCurrentUserIsAdmin()`
— mismo patrón que `admin/actions.ts` original.

## 2. Progreso del alumno

Se agrega `lesson_progress (profile_id, lesson_id, completed_at)` — ver
`supabase/migrations/0002_progreso_planes_suscripciones.sql`.

**Limitación conocida, documentada explícitamente:** no existe forma de confirmar que una
alumna efectivamente vio el video (Bunny no expone un webhook de reproducción a este nivel
de integración). El progreso se marca a mano con un botón "Marcar como completada" bajo el
reproductor. Es una aproximación deliberada, no una promesa de tracking automático.

`toggleLessonProgressAction` re-valida `hasCourseAccess()` antes de escribir — sin eso,
cualquier alumna logueada podría marcar como completada una lección de un curso al que no
tiene acceso conociendo su UUID.

## 3. Rediseño de la zona de alumno

No se reemplaza la paleta ni la tipografía existentes (`--primary` violeta, Nunito Sans +
Varela Round) — se extienden. La inspiración de usabilidad viene de plataformas tipo
Hotmart Club: sidebar de navegación fija en el panel admin, barra de progreso con
checkmarks por lección completada, y tarjetas de curso con "N/M lecciones" en el dashboard.
No se copia ningún elemento visual de marca de Hotmart — solo el patrón de interacción
(barra de progreso + checkmarks + sidebar persistente), que es un patrón genérico de
plataformas de cursos, no una pieza de diseño protegida.

`AdminNav` agrega las tres secciones (Accesos / Contenido / Planes) como sidebar sticky en
desktop y tabs horizontales scrolleables en mobile.

## 4. Planes y suscripciones (MercadoPago)

### 4.1 Por qué MercadoPago y no Stripe/Flow

Decisión del usuario (no técnica): MercadoPago tiene mejor cobertura en Chile/LatAm para
pagos recurrentes que Flow, y evita depender de una cuenta Stripe que puede requerir
verificación adicional para negocios chilenos.

### 4.2 El checkout de Hotmart sigue activo, sin tocarse

MercadoPago es un canal **nuevo**, en paralelo — no reemplaza el checkout de Hotmart que ya
vende el curso en el landing. `enrollments.source` gana el valor `'mercadopago'` junto a
los que ya existían.

### 4.3 Modelo de datos: `plans` y `subscriptions` no deciden el acceso

`plans (course_id, price_amount, currency, billing_interval, interval_months, is_active)` y
`subscriptions (profile_id, plan_id, status, mercadopago_preapproval_id, ...)` son
metadata de facturación. La única fuente de verdad de acceso sigue siendo
`enrollments`/`has_course_access()` (spec original, sección 2.1) — el webhook de
MercadoPago hace upsert en ambas tablas, pero si algún día se desconectan, `enrollments`
manda. Esto evita duplicar la lógica de autorización en dos lugares.

`billing_interval` soporta `one_time | monthly | yearly | custom`. `yearly` se traduce a
`{frequency: 12, frequency_type: 'months'}` porque la API de PreApproval de MercadoPago
**no tiene** un `frequency_type: 'years'` — se verificó contra los tipos reales del SDK
(`node_modules/mercadopago/dist/clients/preApproval/commonTypes.d.ts`), no de memoria.

### 4.4 Checkout: Preference (pago único) vs PreApproval (recurrente)

`lib/mercadopago.ts` crea una `Preference` (Checkout Pro) para planes `one_time`, o una
`PreApproval` (suscripción) para el resto — cada uno con su propio `init_point` al que se
redirige a la alumna. `external_reference` siempre lleva el `plan.id`, que es como el
webhook resuelve a qué plan corresponde cada notificación.

### 4.5 Webhook: única fuente de escritura, firma verificada

`app/api/webhooks/mercadopago/route.ts` verifica la firma con
`WebhookSignatureValidator` (utilidad que exporta el propio SDK oficial, no una
implementación casera de HMAC) antes de tocar cualquier dato. `lib/checkout-actions.ts`
**solo redirige** a MercadoPago — nunca otorga acceso por sí mismo. Si otorgara acceso al
sólo llegar al paso de redirección, cualquiera podría "comprar" sin pagar de verdad.

Estados de `subscriptions.status` son los mismos 4 que devuelve la API de MercadoPago
tal cual (`pending | authorized | paused | cancelled`) — no se inventa un `'active'`
propio: `authorized` **es** el estado de una suscripción vigente cobrando con normalidad.

- `subscription_preapproval` + `authorized` → `grantAccess()` (sin fecha de vencimiento;
  se corta por cambio de estado, no por calendario).
- `subscription_preapproval` + `cancelled`/`paused` → `setStatusForProfileAndCourse(...,
  'revoked')` — variante nueva de `enrollments-repo` para flujos que conocen
  `profileId+courseId` pero no un `enrollmentId`; a diferencia de `grantAccess()`, no crea
  nada si no existía.
- `payment` + `approved` (planes `one_time`) → `grantAccess()`.

### 4.6 Pendiente: cuenta real de MercadoPago

`isMercadoPagoConfigured()` gatea todo: sin `MERCADOPAGO_ACCESS_TOKEN`, `/planes` muestra
"Próximamente" en vez de un botón roto — mismo principio que el resto del proyecto (fallar
visible, no silencioso). **No se puede probar el flujo de pago real** hasta que exista esa
cuenta; queda documentado como pendiente en README-CURSO.md, igual que Clerk/Supabase/Bunny
en su momento.

## 5. Refactors incidentales

- `ProfilesRepo` gana `findOrCreateByEmail()`, que reemplaza la lógica duplicada de
  "buscar por email, si no existe insertar, si choca releer" que vivía inline en
  `grantAccessAction` — ahora también la usa el webhook de MercadoPago.
- El tipo `ActionResult` se centralizó en `lib/action-result.ts`. Antes existían dos copias
  estructuralmente iguales (una en `lib/admin/actions.ts`, otra en
  `components/admin/action-form.tsx`). **Ojo:** un archivo con la directiva `'use server'`
  no puede re-exportar ese tipo desde otro módulo (`export type { X } from '...'`) —
  Turbopack lo trata como si fuera una Server Action real y falla el build
  (`Export ActionResult doesn't exist in target module`). Cada archivo de acciones importa
  el tipo directo de `lib/action-result.ts`, sin re-exportarlo.
- `ActionForm` se movió de `components/admin/` a `components/` porque ahora lo usan tanto
  acciones de admin como de alumno (`progress-actions.ts`).

## 6. Correcciones post-revisión (auditoría adversarial)

Una vez implementado lo de arriba, se corrió una revisión estructurada en 3 dimensiones
(correctitud, seguridad, calidad de diseño) con verificación adversarial de cada hallazgo
(un segundo agente independiente intenta refutarlo leyendo el código real antes de
confirmarlo). De 15 hallazgos reportados, los 15 sobrevivieron la verificación. Se
corrigieron los 15 antes de considerar esto terminado — no se descartó ninguno por baja
severidad.

### 6.1 Identidad del pago — el más importante

**El bug:** `startCheckoutAction` mandaba `payer_email` a MercadoPago solo como *sugerencia*
de a quién facturar. El checkout de MercadoPago permite pagar como invitado con otro correo,
o logueado con una cuenta de MercadoPago distinta. El webhook resolvía a quién otorgar acceso
buscando por `details.payerEmail` (el email real que devuelve la API de MercadoPago después
del pago) — si no coincidía con el email de la alumna, `findOrCreateByEmail` creaba un perfil
"fantasma" sin `clerk_user_id`, y el acceso se otorgaba ahí. La alumna que pagó no vería nada
en su `/dashboard`.

**La corrección:** `external_reference` ahora codifica `plan.id` Y `profile.id`
(`encodeExternalReference`/`decodeExternalReference` en `lib/mercadopago.ts`, separador `|`).
El webhook resuelve el perfil por **ID**, nunca por email — `payer_email` se guarda solo como
dato informativo en `subscriptions.payer_email`. Si el `external_reference` no trae ambas
partes (formato viejo o malformado), el webhook no otorga nada y solo loguea el problema.

### 6.2 Un curso con varios planes — cancelar uno no debe tumbar el acceso completo

**El bug:** `plans.course_id` no es único — un curso puede tener plan mensual y plan anual a
la vez. `enrollments` solo sabe `(profile_id, course_id)`, no qué plan lo otorgó. Cancelar
CUALQUIER suscripción de ese curso revocaba el enrollment entero, aunque la otra suscripción
seguiera `authorized` y cobrando con normalidad.

**La corrección:** antes de revocar por `cancelled`/`paused`, el webhook llama
`subscriptionsRepo.hasOtherAuthorizedForPlans(profileId, otrosPlanesDelMismoCurso,
excluyendoEstaPreapproval)`. Solo revoca si no hay ninguna otra suscripción autorizada para
ese curso.

### 6.3 Emails no verificados en Clerk

`isCurrentUserAdmin()`/`requireIdentity()` resolvían el email con
`primaryEmailAddress ?? emailAddresses[0]` sin chequear `verification.status`. Clerk
documenta explícitamente que ese array puede contener direcciones sin verificar. Se agregó
`lib/clerk-identity.ts` con `resolveVerifiedEmail()`, que solo devuelve una dirección con
`verification.status === 'verified'` — mismo "fallar cerrado" que el resto del proyecto.

### 6.4 Subida de video: identidad de reanudación TUS y errores silenciosos

- **Fingerprint sin videoId:** tus-js-client identifica una subida previa solo por
  nombre/tamaño/fecha del archivo — nunca por `videoId`. Como cada intento crea un video de
  Bunny nuevo con firma propia, reintentar con el mismo archivo podía reanudar la URL de un
  video viejo usando las cabeceras del nuevo. Se agregó un `fingerprint` custom que incluye
  el `videoId`, más `removeFingerprintOnSuccess: true` para no acumular resumes viejos.
- **`findPreviousUploads()` sin `.catch()`:** si esa promesa rechazaba, la UI quedaba
  trabada en "Subiendo… 0%" sin ningún mensaje. Se agregó manejo de error explícito.

### 6.5 Condición de carrera en `order_index`

`nextModuleOrderIndex`/`nextLessonOrderIndex` leen el máximo actual y el insert ocurre en un
paso separado sin transacción. Dos creaciones concurrentes del mismo curso/módulo (doble
click, dos pestañas) podían chocar contra el `unique(...)` del schema. Se agregó un
reintento automático de una vez (`createModuleWithRetry`/`createLessonWithRetry` en
`content-actions.ts`), transparente para quien hizo click.

### 6.6 Accesibilidad y diseño (panel de contenido)

- Los botones "Borrar" combinaban `.nav-account-link` (pensada para el header del landing)
  con `.content-delete-btn`, cuyo `!important` anulaba el `:hover` heredado — sin ningún
  feedback al pasar el mouse. Se reescribió `.content-delete-btn` como clase autónoma.
- Ese mismo rojo (`--red: #ef4444`) no pasaba contraste AA (~3.5-3.8:1 contra el mínimo
  4.5:1). Se cambió al par ya usado y probado en el resto del proyecto para "peligro"
  (`#991b1b` sobre `#fee2e2`, ~7:1).
- El dropzone de subida de video era un `<div onClick>` sin `tabIndex`/`role`/`onKeyDown`, y
  el `<input type="file">` real estaba `hidden` — inalcanzable por teclado. Se agregó
  `role="button"`, `tabIndex`, `onKeyDown` (Enter/Espacio) y `aria-label`.
- No había ningún estilo `:focus-visible` en las 1600+ líneas de `globals.css`. Se agregó
  una regla global usando `var(--primary)` — verificado en vivo con Tab real que aplica
  correctamente.
- El `<details>` de cada curso ocultaba el marcador nativo sin poner reemplazo, a pesar de
  que el propio FAQ del landing ya resuelve esto con `.faq-arrow`. Se agregó el mismo patrón
  (chevron que rota 180° al abrir).
- Los inputs de título de módulo/lección dependían solo del placeholder. Se agregaron
  `<label>` visualmente ocultos (`.sr-only`) asociados por `htmlFor`.
- `.lesson-complete-btn.is-done` perdía el feedback de `:hover` por empate de especificidad
  con la regla declarada antes. Se agregó `.is-done:hover` explícito.
- No había ningún estilo `:disabled` — se agregó una regla global (opacidad + cursor).

## 7. Pruebas

**Corre sin credenciales externas (Vitest):**
- Firma de autorización TUS de Bunny (`signBunnyUploadAuthorization`,
  `createBunnyUploadAuthorization` con `fetch` mockeado).
- Traducción de `billing_interval` a `auto_recurring` de MercadoPago
  (`resolveAutoRecurringSchedule`), incluyendo el caso límite `custom` sin `interval_months`.
- El webhook completo (`route.test.ts`): firma inválida → 401 sin procesar nada;
  `authorized` → otorga acceso; `cancelled`/`paused` → revoca sin crear; pago `approved` →
  otorga; pago `pending` → NO otorga.
- Regresión de `ensure-profile.test.ts` y `resolve-lesson-for-viewer.test.ts` tras agregar
  métodos nuevos a las interfaces de los repos.

**Requiere cuentas reales, no ejecutado por mí (ver README-CURSO.md):**
- Migración `0002_progreso_planes_suscripciones.sql` corrida en Supabase — sin esto,
  `/planes`, `/admin/planes` y el progreso de lecciones fallan contra una tabla que no
  existe.
- Login real como admin para probar `/admin/contenido` de punta a punta (subir un video
  real, crear módulo/lección, verificar que se reproduce) — no tengo la contraseña de la
  cuenta de Clerk de `ADMIN_EMAIL`.
- Flujo de pago real de MercadoPago (falta la cuenta — sección 4.6).
