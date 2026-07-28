import { notFound } from 'next/navigation'
import { createCourseRepo } from '@/lib/repositories/course-repo'
import { createEnrollmentsRepo } from '@/lib/repositories/enrollments-repo'
import { grantAccessAction, setEnrollmentStatusAction } from '@/lib/admin/actions'
import { ActionForm } from '@/components/admin/action-form'
import { isCurrentUserAdmin } from '@/lib/admin/admin-auth'

export default async function AdminPage() {
  // Next puede renderizar el layout y esta page en paralelo (data-fetching
  // concurrente por segmento) — el gate de app/admin/layout.tsx no garantiza
  // que esto no se ejecute antes de resolverse. Se repite el check aqui,
  // igual que ya se repite dentro de cada Server Action (spec, seccion 5.4).
  if (!(await isCurrentUserAdmin())) {
    notFound()
  }

  const courseRepo = createCourseRepo()
  const enrollmentsRepo = createEnrollmentsRepo()

  const courses = await courseRepo.listCourses()
  const courseTitleById = new Map(courses.map((course) => [course.id, course.title]))

  const enrollmentsByCourse = await Promise.all(
    courses.map((course) => enrollmentsRepo.listForCourse(course.id))
  )
  const enrollments = enrollmentsByCourse.flat()

  return (
    <div>
      <h1 className="section-title">Administración de accesos</h1>

      <ActionForm action={grantAccessAction} className="admin-form">
        <h2>Otorgar acceso</h2>
        <div className="admin-form-row">
          <label htmlFor="email">Email del alumno</label>
          <input id="email" name="email" type="email" required placeholder="alumna@email.com" />
        </div>
        <div className="admin-form-row">
          <label htmlFor="courseId">Curso</label>
          <select id="courseId" name="courseId" required defaultValue={courses[0]?.id}>
            {courses.map((course) => (
              <option value={course.id} key={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-form-row">
          <label htmlFor="accessExpiresAt">Vence el (opcional)</label>
          <input id="accessExpiresAt" name="accessExpiresAt" type="date" />
        </div>
        <button type="submit" className="btn-primary">
          Otorgar acceso
        </button>
      </ActionForm>

      <h2 style={{ marginTop: '48px' }}>Alumnos</h2>
      {enrollments.length === 0 ? (
        <p>Todavía no hay accesos otorgados.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Nombre</th>
                <th>Curso</th>
                <th>Estado</th>
                <th>Vence</th>
                <th>Otorgado por</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((enrollment) => (
                <tr key={enrollment.id}>
                  <td>{enrollment.profile.email}</td>
                  <td>{enrollment.profile.full_name ?? '—'}</td>
                  <td>{courseTitleById.get(enrollment.course_id) ?? '—'}</td>
                  <td>
                    <span className={`enrollment-status ${enrollment.status}`}>
                      {enrollment.status === 'active' ? 'Activo' : 'Revocado'}
                    </span>
                  </td>
                  <td>
                    {enrollment.access_expires_at
                      ? new Date(enrollment.access_expires_at).toLocaleDateString('es-CL')
                      : 'Sin vencimiento'}
                  </td>
                  <td>{enrollment.granted_by ?? '—'}</td>
                  <td>
                    <ActionForm action={setEnrollmentStatusAction}>
                      <input type="hidden" name="enrollmentId" value={enrollment.id} />
                      <input
                        type="hidden"
                        name="nextStatus"
                        value={enrollment.status === 'active' ? 'revoked' : 'active'}
                      />
                      <button type="submit" className="nav-account-link">
                        {enrollment.status === 'active' ? 'Revocar' : 'Reactivar'}
                      </button>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
