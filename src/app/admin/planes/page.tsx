import { notFound } from 'next/navigation'
import { isCurrentUserAdmin } from '@/lib/admin/admin-auth'
import { createCourseRepo } from '@/lib/repositories/course-repo'
import { createPlansRepo } from '@/lib/repositories/plans-repo'
import { isMercadoPagoConfigured } from '@/lib/mercadopago'
import { PlansManager } from '@/components/admin/plans-manager'

/** Panel de planes (spec de diseño, seccion 4). Mismo patrón de re-chequeo de admin que el resto de /admin/*. */
export default async function AdminPlansPage() {
  if (!(await isCurrentUserAdmin())) {
    notFound()
  }

  const [courses, plans] = await Promise.all([
    createCourseRepo().listCourses(),
    createPlansRepo().listAll(),
  ])

  return (
    <div>
      <h1 className="section-title">Planes</h1>
      {!isMercadoPagoConfigured() && (
        <p className="admin-form-error" style={{ maxWidth: '640px', marginBottom: '24px' }}>
          MercadoPago todavía no está conectado (falta <code>MERCADOPAGO_ACCESS_TOKEN</code>). Puedes
          crear planes igual, pero en <code>/planes</code> se van a mostrar como &quot;Próximamente&quot;
          hasta que esa cuenta esté lista.
        </p>
      )}
      {courses.length === 0 ? (
        <p>Primero crea un curso en la sección Contenido.</p>
      ) : (
        <PlansManager plans={plans} courses={courses} />
      )}
    </div>
  )
}
