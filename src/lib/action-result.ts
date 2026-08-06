/**
 * Forma comun de retorno de las Server Actions que muestran su resultado en
 * un <ActionForm> (spec, seccion 5.4). Vive en su propio archivo — sin esto,
 * admin/actions.ts y components/action-form.tsx terminaban cada uno con su
 * propia copia del mismo tipo, estructuralmente iguales pero definidas dos
 * veces sin una fuente unica de verdad.
 */
export type ActionResult = { ok: true } | { ok: false; message: string }
