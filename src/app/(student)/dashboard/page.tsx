import Link from 'next/link'
import { requireIdentity } from '@/lib/require-identity'
import { ensureProfile } from '@/lib/ensure-profile'
import { createEnrollmentsRepo } from '@/lib/repositories/enrollments-repo'

export default async function DashboardPage() {
  const identity = await requireIdentity()
  const profile = await ensureProfile(identity)
  const courses = await createEnrollmentsRepo().listActiveCoursesForProfile(profile.id)

  if (courses.length === 0) {
    return (
      <div className="empty-state fade-up visible">
        <h1 className="section-title">Todavía no tienes cursos activos</h1>
        <p className="section-sub">
          Cuando tu acceso esté activo, tus cursos van a aparecer aquí.
        </p>
        <Link href="/" className="btn-primary" style={{ marginTop: '24px', display: 'inline-flex' }}>
          Ver el programa
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="section-title">Tus cursos</h1>
      <div className="dashboard-grid">
        {courses.map((course) => (
          <Link href={`/curso/${course.slug}`} className="dashboard-card" key={course.id}>
            <h3>{course.title}</h3>
            {course.description && <p>{course.description}</p>}
          </Link>
        ))}
      </div>
    </div>
  )
}
