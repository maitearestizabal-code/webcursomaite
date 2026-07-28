import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FaqAccordion } from '@/components/landing/faq-accordion'

const ITEMS = [
  { question: '¿Pregunta uno?', answer: 'Respuesta uno.' },
  { question: '¿Pregunta dos?', answer: 'Respuesta dos.' },
]

describe('FaqAccordion', () => {
  it('abre una pregunta y cierra las demas al abrir otra (acordeon real)', async () => {
    const user = userEvent.setup()
    const { container } = render(<FaqAccordion items={ITEMS} />)

    const details = Array.from(container.querySelectorAll('details'))
    expect(details[0].open).toBe(false)
    expect(details[1].open).toBe(false)

    await user.click(screen.getByText('¿Pregunta uno?'))
    expect(details[0].open).toBe(true)
    expect(details[1].open).toBe(false)

    // Este es el bug real que se encontro en verificacion manual en el
    // navegador: con <details> controlado via onToggle, el toggle nativo
    // del item que se abre nunca queda reflejado porque el toggle del item
    // que se cierra pisa el estado. Debe quedar SOLO el segundo abierto.
    await user.click(screen.getByText('¿Pregunta dos?'))
    expect(details[0].open).toBe(false)
    expect(details[1].open).toBe(true)
  })

  it('cierra la pregunta abierta si se hace click de nuevo sobre ella', async () => {
    const user = userEvent.setup()
    const { container } = render(<FaqAccordion items={ITEMS} />)
    const details = Array.from(container.querySelectorAll('details'))

    await user.click(screen.getByText('¿Pregunta uno?'))
    expect(details[0].open).toBe(true)

    await user.click(screen.getByText('¿Pregunta uno?'))
    expect(details[0].open).toBe(false)
  })
})
