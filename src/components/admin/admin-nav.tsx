'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ITEMS = [
  { href: '/admin', label: 'Accesos', icon: '👥' },
  { href: '/admin/contenido', label: 'Contenido', icon: '🎬' },
  { href: '/admin/planes', label: 'Planes', icon: '💳' },
]

/**
 * Sidebar del panel admin (spec de diseño, seccion 5). Tres secciones planas
 * — no hace falta un componente de navegacion anidada con el catalogo actual
 * de un solo curso; se revisita si el catalogo crece.
 */
export function AdminNav() {
  const pathname = usePathname()

  return (
    <nav className="admin-nav" aria-label="Panel de administración">
      {ITEMS.map((item) => {
        const isActive = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href)
        return (
          <Link
            key={item.href}
            href={item.href}
            className={isActive ? 'admin-nav-link active' : 'admin-nav-link'}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
