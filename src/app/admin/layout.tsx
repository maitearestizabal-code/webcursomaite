import { notFound } from 'next/navigation'
import { isCurrentUserAdmin } from '@/lib/admin/admin-auth'
import { SiteHeader } from '@/components/site-header'

/**
 * Gate de /admin (spec, seccion 5.1). notFound() en vez de redirect/403:
 * no le confirma a un alumno curioso que la ruta existe. isCurrentUserAdmin()
 * ya falla cerrado si no hay sesion o no hay ADMIN_EMAIL configurado.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isCurrentUserAdmin())) {
    notFound()
  }

  return (
    <>
      <SiteHeader />
      <div className="student-shell">
        <div className="container">{children}</div>
      </div>
    </>
  )
}
