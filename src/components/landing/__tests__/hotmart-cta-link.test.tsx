import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HotmartCtaLink } from '@/components/landing/hotmart-cta-link'
import { HOTMART_CHECKOUT_URL } from '@/components/landing/hotmart'

afterEach(() => {
  delete window.fbq
})

describe('HotmartCtaLink', () => {
  it('mantiene el checkout externo y registra el inicio de compra', async () => {
    const user = userEvent.setup()
    window.fbq = vi.fn()
    render(<HotmartCtaLink href={HOTMART_CHECKOUT_URL}>Comprar</HotmartCtaLink>)

    const link = screen.getByRole('link', { name: 'Comprar' })
    expect(link).toHaveAttribute('href', HOTMART_CHECKOUT_URL)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')

    await user.click(link)
    expect(window.fbq).toHaveBeenCalledWith(
      'track',
      'InitiateCheckout',
      expect.objectContaining({ content_name: 'Maternidad en Movimiento' })
    )
  })
})
