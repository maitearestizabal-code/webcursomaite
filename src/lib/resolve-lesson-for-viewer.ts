import 'server-only'
import { ensureProfile, type ClerkIdentity } from '@/lib/ensure-profile'
import { createProfilesRepo, type ProfilesRepo } from '@/lib/repositories/profiles-repo'
import { createCourseRepo, type CourseRepo } from '@/lib/repositories/course-repo'
import { buildBunnyEmbedUrl, getBunnyEnv, type BunnyEnv } from '@/lib/bunny'

export type ResolveLessonResult =
  | { kind: 'not_found' }
  | { kind: 'locked' }
  | { kind: 'ok'; embedUrl: string }

export interface ResolveLessonDeps {
  courseRepo?: CourseRepo
  profilesRepo?: ProfilesRepo
  bunnyEnv?: BunnyEnv
  now?: () => number
}

/**
 * Unico punto donde se decide si una alumna puede ver una leccion (spec,
 * seccion 3.1-3.2). No existe endpoint API aparte: el Server Component de
 * /curso/[slug] llama esto directamente. La decision se toma siempre contra
 * la identidad de Clerk de la sesion actual, nunca contra un parametro que
 * venga del cliente.
 */
export async function resolveLessonForViewer(
  identity: ClerkIdentity,
  lessonId: string,
  deps: ResolveLessonDeps = {}
): Promise<ResolveLessonResult> {
  const profilesRepo = deps.profilesRepo ?? createProfilesRepo()
  const courseRepo = deps.courseRepo ?? createCourseRepo()
  const now = deps.now ?? (() => Math.floor(Date.now() / 1000))

  await ensureProfile(identity, profilesRepo)

  const lesson = await courseRepo.findLessonWithCourseId(lessonId)
  if (!lesson) return { kind: 'not_found' }

  const hasAccess = await courseRepo.hasCourseAccess(
    identity.clerkUserId,
    lesson.course_id
  )
  if (!hasAccess) return { kind: 'locked' }

  const bunnyEnv = deps.bunnyEnv ?? getBunnyEnv()
  const { embedUrl } = buildBunnyEmbedUrl({
    libraryId: bunnyEnv.libraryId,
    videoId: lesson.bunny_video_id,
    tokenAuthKey: bunnyEnv.tokenAuthKey,
    nowUnixSeconds: now(),
  })

  return { kind: 'ok', embedUrl }
}
