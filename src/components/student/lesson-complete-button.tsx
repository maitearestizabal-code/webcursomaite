'use client'

import { ActionForm } from '@/components/action-form'
import { toggleLessonProgressAction } from '@/lib/progress-actions'

interface LessonCompleteButtonProps {
  lessonId: string
  courseSlug: string
  isCompleted: boolean
}

/**
 * Botón manual de "marcar como completada" (spec de diseño, seccion 2). No
 * hay webhook de Bunny que confirme reproduccion real, asi que el progreso
 * se registra por accion explicita de la alumna — limitacion conocida, no
 * un descuido.
 */
export function LessonCompleteButton({ lessonId, courseSlug, isCompleted }: LessonCompleteButtonProps) {
  return (
    <ActionForm action={toggleLessonProgressAction} className="lesson-complete-form">
      <input type="hidden" name="lessonId" value={lessonId} />
      <input type="hidden" name="courseSlug" value={courseSlug} />
      <input type="hidden" name="completed" value={isCompleted ? 'false' : 'true'} />
      <button type="submit" className={isCompleted ? 'lesson-complete-btn is-done' : 'lesson-complete-btn'}>
        {isCompleted ? '✓ Lección completada' : 'Marcar como completada'}
      </button>
    </ActionForm>
  )
}
