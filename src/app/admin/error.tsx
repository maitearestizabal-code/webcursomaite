'use client'

import { useEffect } from 'react'

/**
 * Error boundary de /admin/* (spec original, seccion 6.1 — estaba documentado
 * pero nunca se habia implementado). Sin esto, un error real (ej. la
 * migracion 0002 todavia no corrida contra Supabase) muestra el overlay
 * crudo de Next en vez de un mensaje entendible para quien esta probando
 * el panel.
 */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[admin] error de render', error)
  }, [error])

  return (
    <div className="empty-state">
      <h1 className="section-title">Algo salió mal en el panel</h1>
      <p className="section-sub" style={{ margin: '0 auto 24px' }}>
        Si acabas de agregar el panel de contenido o planes, revisa que la migración
        <code> supabase/migrations/0002_progreso_planes_suscripciones.sql</code> ya se haya
        corrido en el SQL Editor de Supabase — es la causa más probable.
      </p>
      <button type="button" className="btn-primary" onClick={reset}>
        Reintentar
      </button>
    </div>
  )
}
