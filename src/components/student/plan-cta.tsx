'use client'

import { useState } from 'react'
import { startCheckoutAction } from '@/lib/checkout-actions'

interface PlanCtaProps {
  planId: string
  isMercadoPagoConfigured: boolean
}

/**
 * Boton de "Suscribirse" en /planes (spec de diseño, seccion 4.3). Si
 * MercadoPago no esta configurado todavia, se deshabilita con un aviso en vez
 * de dejar que el click falle silenciosamente contra un checkout roto.
 */
export function PlanCta({ planId, isMercadoPagoConfigured }: PlanCtaProps) {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isMercadoPagoConfigured) {
    return (
      <button type="button" className="btn-primary plan-cta-disabled" disabled>
        Próximamente
      </button>
    )
  }

  async function handleClick() {
    setIsPending(true)
    setError(null)
    const result = await startCheckoutAction(planId)
    if (!result.ok) {
      setError(result.message)
      setIsPending(false)
      return
    }
    window.location.href = result.redirectUrl
  }

  return (
    <div>
      <button type="button" className="btn-primary" onClick={handleClick} disabled={isPending}>
        {isPending ? 'Redirigiendo…' : 'Suscribirme'}
      </button>
      {error && <p className="admin-form-error" style={{ marginTop: '12px' }}>{error}</p>}
    </div>
  )
}
