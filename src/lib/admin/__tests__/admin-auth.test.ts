import { describe, expect, it } from 'vitest'
import { matchesAdminEmail } from '@/lib/admin/admin-auth'

describe('matchesAdminEmail', () => {
  it('compara case-insensitive y con espacios recortados', () => {
    expect(
      matchesAdminEmail({ email: '  Admin@Example.com ', adminEmail: 'admin@example.com' })
    ).toBe(true)
  })

  it('falla cerrado cuando no hay ADMIN_EMAIL configurado', () => {
    expect(matchesAdminEmail({ email: 'admin@example.com', adminEmail: undefined })).toBe(false)
  })

  it('falla cerrado cuando no hay usuario (no logueado)', () => {
    expect(matchesAdminEmail({ email: undefined, adminEmail: 'admin@example.com' })).toBe(false)
  })

  it('rechaza un email distinto', () => {
    expect(
      matchesAdminEmail({ email: 'alumna@example.com', adminEmail: 'admin@example.com' })
    ).toBe(false)
  })
})
