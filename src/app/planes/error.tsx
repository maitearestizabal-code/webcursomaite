'use client'

import { useEffect } from 'react'
import { SiteHeader } from '@/components/site-header'

/** Error boundary de /planes — ver src/app/admin/error.tsx para el motivo. */
export default function PlanesError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[planes] error de render', error)
  }, [error])

  return (
    <>
      <SiteHeader />
      <div className="student-shell">
        <div className="container">
          <div className="empty-state">
            <h1 className="section-title">No pudimos cargar los planes</h1>
            <p className="section-sub" style={{ margin: '0 auto 24px' }}>
              Intenta de nuevo en un momento.
            </p>
            <button type="button" className="btn-primary" onClick={reset}>
              Reintentar
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
