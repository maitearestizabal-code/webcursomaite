import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LessonCompleteButton } from '@/components/student/lesson-complete-button'

const toggleLessonProgressAction = vi.fn()
vi.mock('@/lib/progress-actions', () => ({
  toggleLessonProgressAction: (...args: unknown[]) => toggleLessonProgressAction(...args),
}))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('LessonCompleteButton', () => {
  it('muestra "Marcar como completada" y manda completed=true cuando no esta completada', async () => {
    toggleLessonProgressAction.mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    render(<LessonCompleteButton lessonId="lesson-1" courseSlug="curso-x" isCompleted={false} />)

    const button = screen.getByRole('button', { name: 'Marcar como completada' })
    expect(button).not.toHaveClass('is-done')

    await user.click(button)

    const formData = toggleLessonProgressAction.mock.calls[0][0] as FormData
    expect(formData.get('lessonId')).toBe('lesson-1')
    expect(formData.get('courseSlug')).toBe('curso-x')
    expect(formData.get('completed')).toBe('true')
  })

  it('muestra "✓ Lección completada" y manda completed=false cuando ya esta completada', async () => {
    toggleLessonProgressAction.mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    render(<LessonCompleteButton lessonId="lesson-1" courseSlug="curso-x" isCompleted={true} />)

    const button = screen.getByRole('button', { name: '✓ Lección completada' })
    expect(button).toHaveClass('is-done')

    await user.click(button)

    const formData = toggleLessonProgressAction.mock.calls[0][0] as FormData
    expect(formData.get('completed')).toBe('false')
  })

  it('muestra el mensaje de error si la accion falla', async () => {
    toggleLessonProgressAction.mockResolvedValue({ ok: false, message: 'No tienes acceso a esta lección.' })
    const user = userEvent.setup()
    render(<LessonCompleteButton lessonId="lesson-1" courseSlug="curso-x" isCompleted={false} />)

    await user.click(screen.getByRole('button'))

    expect(await screen.findByText('No tienes acceso a esta lección.')).toBeInTheDocument()
  })
})
