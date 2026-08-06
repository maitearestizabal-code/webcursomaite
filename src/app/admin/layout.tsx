import { notFound } from 'next/navigation'
import { isCurrentUserAdmin } from '@/lib/admin/admin-auth'
import { SiteHeader } from '@/components/site-header'
import { AdminNav } from '@/components/admin/admin-nav'

/**
 * Gate de /admin (spec, seccion 5.1). notFound() en vez de redirect/403:
 * no le confirma a un alumno curioso que la ruta existe. isCurrentUserAdmin()
 * ya falla cerrado si no hay sesion o no hay ADMIN_EMAIL configurado.
 *
 * A partir del panel de contenido (spec de diseño, seccion 5), este layout
 * agrega el sidebar de <AdminNav> — comun a /admin, /admin/contenido y
 * /admin/planes.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isCurrentUserAdmin())) {
    notFound()
  }

  return (
    <>
      <SiteHeader />
      <div className="admin-shell">
        <div className="container admin-shell-layout">
          <AdminNav />
          <div className="admin-shell-content">{children}</div>
        </div>
      </div>
    </>
  )
}
