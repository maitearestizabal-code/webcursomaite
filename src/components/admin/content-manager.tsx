'use client'

import { useState } from 'react'
import { ActionForm } from '@/components/action-form'
import { CoursePanel } from '@/components/admin/course-panel'
import { createCourseAction } from '@/lib/admin/content-actions'
import type { Course, CourseModule, Lesson } from '@/lib/supabase/types'

export interface CourseWithStructure {
  course: Course
  modules: Array<CourseModule & { lessons: Lesson[] }>
}

interface ContentManagerProps {
  courses: CourseWithStructure[]
}

/** Raíz de /admin/contenido: lista de cursos + form para crear uno nuevo. */
export function ContentManager({ courses }: ContentManagerProps) {
  const [isAddingCourse, setIsAddingCourse] = useState(courses.length === 0)

  return (
    <div className="content-manager">
      {courses.map(({ course, modules }) => (
        <CoursePanel key={course.id} course={course} modules={modules} />
      ))}

      {isAddingCourse ? (
        <ActionForm action={createCourseAction} className="admin-form">
          <h2>Nuevo curso</h2>
          <div className="admin-form-row">
            <label htmlFor="course-title">Título</label>
            <input id="course-title" name="title" required />
          </div>
          <div className="admin-form-row">
            <label htmlFor="course-slug">Slug (para la URL /curso/…)</label>
            <input id="course-slug" name="slug" placeholder="maternidad-en-movimiento" required />
          </div>
          <div className="admin-form-row">
            <label htmlFor="course-description">Descripción (opcional)</label>
            <input id="course-description" name="description" />
          </div>
          <button type="submit" className="btn-primary">
            Crear curso
          </button>
        </ActionForm>
      ) : (
        <button type="button" className="content-add-btn" onClick={() => setIsAddingCourse(true)}>
          + Agregar otro curso
        </button>
      )}
    </div>
  )
}
