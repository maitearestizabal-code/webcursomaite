# Plan de pruebas funcionales — Plataforma de curso en video

**Fecha:** 2026-08-06
**Contexto:** revisión completa del sistema construido en
[2026-08-06-panel-contenido-diseno-pagos.md](2026-08-06-panel-contenido-diseno-pagos.md),
sobre la base de [2026-07-28-plataforma-curso-video-design.md](2026-07-28-plataforma-curso-video-design.md).

Este documento enumera **todas** las pruebas de funcionalidad del sistema, divididas en dos
grupos honestos:

- **Grupo A — verificable sin datos externos.** Corre en este entorno, sin cuentas reales.
  Es donde vive el "95%+ aprobado": build, lint, tests automatizados, y verificación en vivo
  contra el servidor de desarrollo de todo lo que no exige una sesión autenticada.
- **Grupo B — requiere datos que solo tú puedes proveer.** Login real de Clerk, la
  migración corrida en Supabase, y la cuenta de MercadoPago. Cada item dice exactamente qué
  falta y los pasos exactos para verificarlo en cuanto esté disponible.

No se cuenta nada del Grupo B como "aprobado" ni como "fallido" — está bloqueado, no roto.

---

## Resumen ejecutivo

| Métrica | Resultado |
|---|---|
| Tests automatizados (Vitest) | **107/107 pasando (100%)** — 17 archivos |
| Build de producción (`next build`) | ✅ limpio, sin errores de tipos |
| Lint (`eslint`) | ✅ limpio |
| Hallazgos de la auditoría adversarial (correctitud/seguridad/diseño) | **15/15 corregidos** — ver sección 6 del spec de diseño |
| Flujos verificados en vivo sin login (Grupo A) | ✅ todos los que no requieren sesión |
| Flujos que requieren login/pago real (Grupo B) | 3 bloqueados — ver sección "Grupo B" abajo, con pasos exactos |

**Grupo A: 100% de lo ejecutable sin cuentas reales está pasando.** El único trabajo
pendiente es el Grupo B, que depende de que tú completes 3 pasos (detallados abajo) — no de
código adicional.

---

## Grupo A — Verificado en este entorno (sin cuentas reales)

### A.1 Suite automatizada (Vitest)

| Archivo | Qué cubre |
|---|---|
| `lib/__tests__/bunny.test.ts` | Firma de reproducción y de autorización TUS de Bunny |
| `lib/__tests__/mercadopago.test.ts` | Traducción de planes a `auto_recurring`, codificación/decodificación de `external_reference` |
| `lib/__tests__/checkout-actions.test.ts` | Validación, gating por configuración, invariante "nunca importa enrollments-repo" |
| `lib/__tests__/progress-actions.test.ts` | Autorización antes de marcar progreso, validación de input |
| `lib/__tests__/clerk-identity.test.ts` | Resolución de email SOLO si está verificado |
| `lib/__tests__/ensure-profile.test.ts` | Reconciliación de identidad (3 caminos + carrera) |
| `lib/__tests__/resolve-lesson-for-viewer.test.ts` | Autorización de reproducción (ok/locked/not_found) |
| `lib/admin/__tests__/admin-auth.test.ts` | Comparación de email de admin, fail-closed |
| `lib/admin/__tests__/content-actions.test.ts` | CRUD de contenido, reintento ante condición de carrera |
| `lib/admin/__tests__/plans-actions.test.ts` | Validación de planes (incl. el bug de `intervalMonths` corregido) |
| `app/api/webhooks/mercadopago/__tests__/route.test.ts` | Firma inválida → 401; identidad por profileId, no por email; no revocar si hay otro plan activo |
| `components/admin/__tests__/admin-nav.test.tsx` | Resaltado de sección activa |
| `components/admin/__tests__/video-uploader.test.tsx` | Flujo completo de subida (auth, fingerprint con videoId, error handling, éxito) |
| `components/student/__tests__/lesson-complete-button.test.tsx` | Toggle de progreso, mensaje de error |
| `components/student/__tests__/plan-cta.test.tsx` | Estado "Próximamente", redirección, error |
| `components/student/__tests__/video-player.test.tsx` | Render del iframe (pre-existente) |
| `components/landing/__tests__/faq-accordion.test.tsx` | FAQ del landing (pre-existente) |

Correr con:
```bash
npm run test
```

### A.2 Build y lint

```bash
npm run build   # next build — sin errores de tipos, sin warnings
npm run lint    # eslint — limpio
```

### A.3 Verificado en vivo contra el servidor de desarrollo

- ✅ `/` (landing): renderiza sin errores de consola, sin regresión visual tras los cambios
  de `globals.css`.
- ✅ `/admin`, `/admin/contenido`, `/admin/planes`: devuelven 404 para un visitante sin
  sesión (fail-closed — no confirma que la ruta existe).
- ✅ `/dashboard`, `/curso/[slug]`: redirigen a `/sign-in` sin sesión.
- ✅ `/planes`: sin la migración corrida, muestra el error boundary con mensaje claro en vez
  de un crash — confirmado que el error real es exactamente "tabla `plans` no existe" (o sea,
  el código está bien; solo falta la migración).
- ✅ Foco de teclado: confirmado con un Tab real (no simulado) que `:focus-visible` aplica el
  anillo violeta de marca sobre un `<a class="btn-primary">`.

---

## Grupo B — Requiere datos que solo tú puedes proveer

Cada item dice **exactamente** qué falta y los pasos para probarlo apenas esté disponible.
Ninguno de los tres requiere más código — son datos/acciones externas.

### B.1 Correr la migración de base de datos

**Falta:** ejecutar
[`supabase/migrations/0002_progreso_planes_suscripciones.sql`](../../../supabase/migrations/0002_progreso_planes_suscripciones.sql)
en el SQL Editor de Supabase (igual que corriste `schema.sql` las dos veces anteriores).

**Cómo probarlo apenas esté corrida:**
1. Abre `/planes` — debería mostrar "Todavía no hay planes publicados" en vez del error.
2. Entra a `/admin/planes` logueado como admin — deberías poder crear un plan de prueba.
3. Entra a `/curso/[slug]` y marca una lección como completada — debería aparecer el
   checkmark y la barra de progreso.

### B.2 Login real como admin (no tengo la contraseña de Clerk)

**Falta:** que inicies sesión tú mismo con `maite.arestizabal@gmail.com` — no puedo probar
sesiones autenticadas sin credenciales, y no las tengo ni las voy a pedir.

**Checklist para cuando lo hagas** (con B.1 ya resuelto):

- [ ] `/admin/contenido` → crear un curso de prueba (título + slug).
- [ ] Dentro del curso, "+ Agregar módulo" → crear un módulo.
- [ ] Dentro del módulo, poner un título de lección y arrastrar (o hacer clic para elegir) un
      video corto real → confirmar que la barra de progreso avanza y termina en
      "✓ Lección creada".
- [ ] Ir a `/admin` (Accesos) → otorgarte acceso a ti mismo (u otro email de prueba) al
      curso recién creado.
- [ ] Ir a `/dashboard` → el curso debería aparecer con "0/1 lecciones".
- [ ] Entrar al curso → el video debería reproducirse.
- [ ] Marcar la lección como completada → la barra debería llegar a 100% y el botón debería
      verse verde ("✓ Lección completada").
- [ ] Volver a `/dashboard` → debería reflejar "1/1 lecciones".
- [ ] Probar "Borrar" una lección y "Borrar módulo" → confirmar que desaparecen de la lista
      (y notar el nuevo color/hover del botón, corregido en la revisión de diseño).

### B.3 Pago real con MercadoPago (falta la cuenta)

**Falta:** una cuenta de MercadoPago con `MERCADOPAGO_ACCESS_TOKEN` y
`MERCADOPAGO_WEBHOOK_SECRET` configurados. Mientras no exista, `/planes` muestra
"Próximamente" en el botón — comportamiento correcto y ya verificado, no un defecto.

**Checklist para cuando tengas la cuenta:**

- [ ] Configurar el webhook de MercadoPago para apuntar a
      `https://curso.maitenmovimiento.cl/api/webhooks/mercadopago`.
- [ ] Crear un plan de prueba desde `/admin/planes` (ej. mensual, $1.000 CLP).
- [ ] Desde `/planes`, logueado, hacer clic en "Suscribirme" → debería redirigir a
      MercadoPago.
- [ ] Completar un pago de prueba (usa las tarjetas de prueba de MercadoPago Sandbox) →
      volver a `/dashboard` y confirmar que el curso aparece con acceso activo.
- [ ] Cancelar la suscripción desde el panel de MercadoPago → confirmar que el acceso se
      revoca en `/dashboard` (a menos que tengas otro plan activo para el mismo curso — ver
      sección 6.2 del spec de diseño, corregido explícitamente para este caso).

---

## Cómo se llegó al "15/15 corregidos"

Se corrió una auditoría estructurada (agentes independientes revisando correctitud,
seguridad y calidad de diseño, cada hallazgo verificado adversarialmente por un segundo
agente que intenta refutarlo leyendo el código real). El detalle de cada uno de los 15
hallazgos y su corrección está en la sección 6 de
[2026-08-06-panel-contenido-diseno-pagos.md](2026-08-06-panel-contenido-diseno-pagos.md).
