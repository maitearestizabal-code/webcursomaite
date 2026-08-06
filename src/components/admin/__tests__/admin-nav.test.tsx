import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AdminNav } from '@/components/admin/admin-nav'

const usePathname = vi.fn()
vi.mock('next/navigation', () => ({ usePathname: () => usePathname() }))

describe('AdminNav', () => {
  it('renderiza las tres secciones', () => {
    usePathname.mockReturnValue('/admin')
    render(<AdminNav />)

    expect(screen.getByRole('link', { name: /Accesos/ })).toHaveAttribute('href', '/admin')
    expect(screen.getByRole('link', { name: /Contenido/ })).toHaveAttribute('href', '/admin/contenido')
    expect(screen.getByRole('link', { name: /Planes/ })).toHaveAttribute('href', '/admin/planes')
  })

  it('marca "Accesos" como activo solo en /admin exacto, no en sub-rutas', () => {
    usePathname.mockReturnValue('/admin/contenido')
    render(<AdminNav />)

    expect(screen.getByRole('link', { name: /Accesos/ })).not.toHaveClass('active')
    expect(screen.getByRole('link', { name: /Contenido/ })).toHaveClass('active')
  })

  it('marca "Planes" como activo en /admin/planes', () => {
    usePathname.mockReturnValue('/admin/planes')
    render(<AdminNav />)

    expect(screen.getByRole('link', { name: /Planes/ })).toHaveClass('active')
    expect(screen.getByRole('link', { name: /Contenido/ })).not.toHaveClass('active')
  })
})
