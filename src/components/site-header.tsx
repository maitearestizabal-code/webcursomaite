'use client'

import Link from 'next/link'
import { Show, SignInButton, UserButton } from '@clerk/nextjs'

/**
 * Header compartido por el landing y por toda la zona de alumno (spec,
 * seccion 4.1). Mismo <nav> y estilos del sitio actual; solo el lado
 * derecho cambia segun el estado de sesion de Clerk.
 */
export function SiteHeader() {
  return (
    <nav>
      <div className="container">
        <Link href="/" className="nav-logo">
          Maternidad <span>en Movimiento</span>
        </Link>
        <div className="nav-actions">
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button type="button" className="nav-account-link">
                Iniciar sesión
              </button>
            </SignInButton>
            <a href="#pricing" className="btn-primary nav-cta">
              Ver oferta
            </a>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard" className="nav-account-link">
              Mi cuenta
            </Link>
            <UserButton />
          </Show>
        </div>
      </div>
    </nav>
  )
}
