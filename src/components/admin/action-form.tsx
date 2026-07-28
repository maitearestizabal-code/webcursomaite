'use client'

import { useActionState } from 'react'
import type { ActionResult } from '@/lib/admin/actions'
import type { ReactNode } from 'react'

interface ActionFormProps {
  action: (formData: FormData) => Promise<ActionResult>
  className?: string
  children: ReactNode
}

const INITIAL_STATE: ActionResult = { ok: true }

/**
 * Envuelve un Server Action que devuelve ActionResult para poder mostrar el
 * mensaje de error en la UI (spec, seccion 5.4). useActionState es lo que
 * permite pasar una funcion que retorna datos como `action` de un <form> —
 * un <form action={fn}> plano solo acepta fn: (FormData) => void|Promise<void>.
 */
export function ActionForm({ action, className, children }: ActionFormProps) {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    async (_previous, formData) => action(formData),
    INITIAL_STATE
  )

  return (
    <form action={formAction} className={className}>
      {children}
      {!state.ok && <p className="admin-form-error">{state.message}</p>}
    </form>
  )
}
