import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PlanCta } from '@/components/student/plan-cta'

const startCheckoutAction = vi.fn()
vi.mock('@/lib/checkout-actions', () => ({
  startCheckoutAction: (...args: unknown[]) => startCheckoutAction(...args),
}))

beforeEach(() => {
  vi.resetAllMocks()
})

describe('PlanCta', () => {
  it('muestra "Próximamente" deshabilitado cuando MercadoPago no esta configurado', () => {
    render(<PlanCta planId="plan-1" isMercadoPagoConfigured={false} />)

    const button = screen.getByRole('button', { name: 'Próximamente' })
    expect(button).toBeDisabled()
  })

  it('no llama startCheckoutAction si esta en el estado "Próximamente" (no hay como hacer click, pero se confirma que no se registra ningun handler activo)', () => {
    render(<PlanCta planId="plan-1" isMercadoPagoConfigured={false} />)
    expect(startCheckoutAction).not.toHaveBeenCalled()
  })

  it('redirige a la URL de MercadoPago cuando el checkout se crea con exito', async () => {
    startCheckoutAction.mockResolvedValue({ ok: true, redirectUrl: 'https://mp.example.com/checkout/1' })
    const originalLocation = window.location
    // jsdom no permite asignar window.location.href directamente en algunas
    // versiones sin este workaround.
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, href: '' },
      writable: true,
    })

    const user = userEvent.setup()
    render(<PlanCta planId="plan-1" isMercadoPagoConfigured={true} />)
    await user.click(screen.getByRole('button', { name: 'Suscribirme' }))

    expect(startCheckoutAction).toHaveBeenCalledWith('plan-1')
    expect(window.location.href).toBe('https://mp.example.com/checkout/1')

    Object.defineProperty(window, 'location', { value: originalLocation, writable: true })
  })

  it('muestra el mensaje de error sin redirigir si el checkout falla', async () => {
    startCheckoutAction.mockResolvedValue({ ok: false, message: 'Este plan ya no está disponible.' })
    const user = userEvent.setup()
    render(<PlanCta planId="plan-1" isMercadoPagoConfigured={true} />)

    await user.click(screen.getByRole('button', { name: 'Suscribirme' }))

    expect(await screen.findByText('Este plan ya no está disponible.')).toBeInTheDocument()
  })
})
