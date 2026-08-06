import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireIdentity } from '@/lib/require-identity'
import { ensureProfile } from '@/lib/ensure-profile'
import { createCourseRepo } from '@/lib/repositories/course-repo'
import { createLessonProgressRepo } from '@/lib/repositories/lesson-progress-repo'
import { resolveLessonForViewer } from '@/lib/resolve-lesson-for-viewer'
import { VideoPlayer } from '@/components/student/video-player'
import { LessonCompleteButton } from '@/components/student/lesson-complete-button'

interface CursoPageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ leccion?: string }>
}

export default async function CursoPage({ params, searchParams }: CursoPageProps) {
  const { slug } = await params
  const { leccion } = await searchParams
  const identity = await requireIdentity()

  const courseRepo = createCourseRepo()
  const course = await courseRepo.findCourseBySlug(slug)
  if (!course) notFound()

  const modules = await courseRepo.listModulesWithLessons(course.id)
  // hasAccess decide que se ve en el sidebar para TODAS las lecciones a la
  // vez; resolveLessonForViewer() vuelve a resolverlo internamente para la
  // leccion seleccionada porque es la unica funcion que autoriza y firma un
  // video (spec, seccion 3.1/4.3) — una llamada extra, barata, no un bug.
  const hasAccess = await courseRepo.hasCourseAccess(identity.clerkUserId, course.id)

  const allLessons = modules.flatMap((mod) => mod.lessons)
  const selectedLessonId = leccion ?? allLessons[0]?.id
  const selectedLesson = allLessons.find((lesson) => lesson.id === selectedLessonId)

  const videoResult = selectedLessonId
    ? await resolveLessonForViewer(identity, selectedLessonId)
    : null

  // Progreso (spec de diseño, seccion 2): solo tiene sentido calcularlo si
  // hay acceso — sin acceso ninguna leccion es reproducible, asi que ninguna
  // puede estar "completada" todavia.
  const completedLessonIds = hasAccess
    ? await (async () => {
        const profile = await ensureProfile(identity)
        return createLessonProgressRepo().listCompletedLessonIds(
          profile.id,
          allLessons.map((lesson) => lesson.id)
        )
      })()
    : new Set<string>()
  const completedCount = allLessons.filter((lesson) => completedLessonIds.has(lesson.id)).length
  const progressPercent = allLessons.length > 0 ? Math.round((completedCount / allLessons.length) * 100) : 0

  return (
    <div className="course-layout">
      <aside className="course-sidebar">
        <h2>{course.title}</h2>
        {hasAccess && allLessons.length > 0 && (
          <div className="course-progress">
            <div className="course-progress-bar">
              <div className="course-progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>
            <span className="course-progress-label">
              {completedCount}/{allLessons.length} lecciones completadas
            </span>
          </div>
        )}
        {modules.map((mod) => (
          <div className="module-group" key={mod.id}>
            <h3>{mod.title}</h3>
            <ul>
              {mod.lessons.map((lesson) => {
                if (!hasAccess) {
                  return (
                    <li className="lesson-locked" key={lesson.id}>
                      <LockIcon />
                      {lesson.title}
                    </li>
                  )
                }
                const isSelected = lesson.id === selectedLessonId
                const isCompleted = completedLessonIds.has(lesson.id)
                return (
                  <li key={lesson.id}>
                    <Link
                      href={`/curso/${slug}?leccion=${lesson.id}`}
                      className={isSelected ? 'lesson-link active' : 'lesson-link'}
                    >
                      {isCompleted && <CheckIcon />}
                      {lesson.title}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </aside>

      <div className="course-content">
        {videoResult?.kind === 'ok' && selectedLesson && (
          <>
            <VideoPlayer embedUrl={videoResult.embedUrl} title={selectedLesson.title} />
            <LessonCompleteButton
              lessonId={selectedLesson.id}
              courseSlug={slug}
              isCompleted={completedLessonIds.has(selectedLesson.id)}
            />
          </>
        )}

        {(!hasAccess || videoResult?.kind === 'locked') && (
          <div className="locked-panel">
            <LockIcon size={32} />
            <h3>Comprá el curso para ver esta lección</h3>
            <p>
              Escríbenos a{' '}
              <a href="mailto:maitenmovimiento@gmail.com">maitenmovimiento@gmail.com</a> o por
              WhatsApp para activar tu acceso.
            </p>
          </div>
        )}

        {videoResult?.kind === 'not_found' && <p>Esta lección no existe.</p>}

        {!selectedLessonId && (
          <p>Este curso todavía no tiene lecciones publicadas.</p>
        )}
      </div>
    </div>
  )
}

function LockIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--text-muted)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--green)"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="lesson-check-icon"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}
