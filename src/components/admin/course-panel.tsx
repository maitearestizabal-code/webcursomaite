'use client'

import { useId, useState } from 'react'
import { ActionForm } from '@/components/action-form'
import { ModulePanel } from '@/components/admin/module-panel'
import { createModuleAction } from '@/lib/admin/content-actions'
import type { Course, CourseModule, Lesson } from '@/lib/supabase/types'

interface CoursePanelProps {
  course: Course
  modules: Array<CourseModule & { lessons: Lesson[] }>
}

/** Un curso dentro de /admin/contenido: sus módulos + el form para agregar uno nuevo. */
export function CoursePanel({ course, modules }: CoursePanelProps) {
  const [isAddingModule, setIsAddingModule] = useState(false)
  const moduleTitleId = useId()

  return (
    <details className="content-course" open>
      <summary>
        <strong>{course.title}</strong>
        <span className="content-course-slug">/{course.slug}</span>
        <span className="content-course-chevron" aria-hidden="true">
          <ChevronIcon />
        </span>
      </summary>

      <div className="content-course-body">
        {modules.map((courseModule) => (
          <ModulePanel key={courseModule.id} courseModule={courseModule} lessons={courseModule.lessons} />
        ))}

        {isAddingModule ? (
          <ActionForm action={createModuleAction} className="content-inline-form">
            <input type="hidden" name="courseId" value={course.id} />
            <label htmlFor={moduleTitleId} className="sr-only">
              Título del módulo
            </label>
            <input id={moduleTitleId} name="title" placeholder="Título del módulo" required autoFocus />
            <button type="submit" className="btn-primary content-btn-sm">
              Crear módulo
            </button>
          </ActionForm>
        ) : (
          <button type="button" className="content-add-btn" onClick={() => setIsAddingModule(true)}>
            + Agregar módulo
          </button>
        )}
      </div>
    </details>
  )
}

function ChevronIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
