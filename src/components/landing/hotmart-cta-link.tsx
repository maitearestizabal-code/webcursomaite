'use client'

import type { ReactNode } from 'react'

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
  }
}

interface HotmartCtaLinkProps {
  href: string
  className?: string
  style?: React.CSSProperties
  children: ReactNode
}

/**
 * Enlace de checkout de Hotmart que dispara el evento InitiateCheckout del
 * Meta Pixel al click, igual que el <script> del sitio estatico original.
 */
export function HotmartCtaLink({ href, className, style, children }: HotmartCtaLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      style={style}
      onClick={() => {
        window.fbq?.('track', 'InitiateCheckout', {
          content_name: 'Maternidad en Movimiento',
          content_ids: ['curso-maternidad-movimiento'],
          content_category: 'Curso prenatal',
          value: 18.87,
          currency: 'USD',
        })
      }}
    >
      {children}
    </a>
  )
}
