'use client'

import { useEffect } from 'react'

/** Error boundary de /dashboard y /curso/* — ver src/app/admin/error.tsx para el motivo. */
export default function StudentError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[student] error de render', error)
  }, [error])

  return (
    <div className="empty-state">
      <h1 className="section-title">Algo salió mal</h1>
      <p className="section-sub" style={{ margin: '0 auto 24px' }}>
        Intenta de nuevo. Si el problema sigue, escríbenos a{' '}
        <a href="mailto:maitenmovimiento@gmail.com">maitenmovimiento@gmail.com</a>.
      </p>
      <button type="button" className="btn-primary" onClick={reset}>
        Reintentar
      </button>
    </div>
  )
}
