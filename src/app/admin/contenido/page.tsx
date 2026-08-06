import { notFound } from 'next/navigation'
import { isCurrentUserAdmin } from '@/lib/admin/admin-auth'
import { createCourseRepo } from '@/lib/repositories/course-repo'
import { ContentManager, type CourseWithStructure } from '@/components/admin/content-manager'

/**
 * Panel de contenido (spec de diseño, seccion 3): crear cursos/módulos y
 * subir lecciones sin tocar el SQL Editor de Supabase ni el dashboard de
 * Bunny a mano. Repite el check de admin (mismo motivo que app/admin/page.tsx
 * — un layout no protege de forma confiable a su page hija, ver spec original
 * seccion "Correcciones durante la implementación").
 */
export default async function AdminContentPage() {
  if (!(await isCurrentUserAdmin())) {
    notFound()
  }

  const courseRepo = createCourseRepo()
  const courses = await courseRepo.listCourses()
  const coursesWithStructure: CourseWithStructure[] = await Promise.all(
    courses.map(async (course) => ({
      course,
      modules: await courseRepo.listModulesWithLessons(course.id),
    }))
  )

  return (
    <div>
      <h1 className="section-title">Contenido</h1>
      <p className="section-sub" style={{ marginBottom: '32px' }}>
        Crea cursos, módulos y sube lecciones directo desde aquí — el video se sube directo a
        Bunny desde tu navegador, sin pasar por el dashboard de Bunny ni el SQL Editor.
      </p>
      <ContentManager courses={coursesWithStructure} />
    </div>
  )
}
