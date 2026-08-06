import Link from 'next/link'
import { requireIdentity } from '@/lib/require-identity'
import { ensureProfile } from '@/lib/ensure-profile'
import { createEnrollmentsRepo } from '@/lib/repositories/enrollments-repo'
import { createCourseRepo } from '@/lib/repositories/course-repo'
import { createLessonProgressRepo } from '@/lib/repositories/lesson-progress-repo'

interface CourseCardData {
  id: string
  slug: string
  title: string
  description: string | null
  completedCount: number
  totalLessons: number
}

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

  // Progreso por curso (spec de diseño, seccion 2). Con "un solo curso
  // activo" (spec original, seccion 1) este N+1 es intrascendente; se
  // revisita si el catalogo crece de verdad.
  const courseRepo = createCourseRepo()
  const progressRepo = createLessonProgressRepo()
  const coursesWithProgress: CourseCardData[] = await Promise.all(
    courses.map(async (course) => {
      const modules = await courseRepo.listModulesWithLessons(course.id)
      const lessonIds = modules.flatMap((mod) => mod.lessons.map((lesson) => lesson.id))
      const completed = await progressRepo.listCompletedLessonIds(profile.id, lessonIds)
      return {
        id: course.id,
        slug: course.slug,
        title: course.title,
        description: course.description,
        completedCount: completed.size,
        totalLessons: lessonIds.length,
      }
    })
  )

  return (
    <div>
      <h1 className="section-title">Tus cursos</h1>
      <div className="dashboard-grid">
        {coursesWithProgress.map((course) => {
          const percent =
            course.totalLessons > 0 ? Math.round((course.completedCount / course.totalLessons) * 100) : 0
          return (
            <Link href={`/curso/${course.slug}`} className="dashboard-card" key={course.id}>
              <h3>{course.title}</h3>
              {course.description && <p>{course.description}</p>}
              {course.totalLessons > 0 && (
                <div className="dashboard-card-progress">
                  <div className="course-progress-bar">
                    <div className="course-progress-fill" style={{ width: `${percent}%` }} />
                  </div>
                  <span className="course-progress-label">
                    {course.completedCount}/{course.totalLessons} lecciones
                  </span>
                </div>
              )}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
