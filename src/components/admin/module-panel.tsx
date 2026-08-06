'use client'

import { useRouter } from 'next/navigation'
import { ActionForm } from '@/components/action-form'
import { VideoUploader } from '@/components/admin/video-uploader'
import { deleteLessonAction, deleteModuleAction } from '@/lib/admin/content-actions'
import type { CourseModule, Lesson } from '@/lib/supabase/types'

interface ModulePanelProps {
  courseModule: CourseModule
  lessons: Lesson[]
}

/** Un módulo dentro de /admin/contenido: sus lecciones + el subidor de video para agregar una nueva. */
export function ModulePanel({ courseModule, lessons }: ModulePanelProps) {
  const router = useRouter()

  return (
    <div className="content-module">
      <div className="content-module-header">
        <h4>{courseModule.title}</h4>
        <ActionForm action={deleteModuleAction}>
          <input type="hidden" name="moduleId" value={courseModule.id} />
          <button type="submit" className="content-delete-btn">
            Borrar módulo
          </button>
        </ActionForm>
      </div>

      {lessons.length > 0 && (
        <ul className="content-lesson-list">
          {lessons.map((lesson) => (
            <li key={lesson.id}>
              <span>{lesson.title}</span>
              <ActionForm action={deleteLessonAction}>
                <input type="hidden" name="lessonId" value={lesson.id} />
                <button type="submit" className="content-delete-btn">
                  Borrar
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}

      <VideoUploader moduleId={courseModule.id} onLessonCreated={() => router.refresh()} />
    </div>
  )
}
