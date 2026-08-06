import { describe, expect, it } from 'vitest'
import { resolveVerifiedEmail } from '@/lib/clerk-identity'
import type { User } from '@clerk/nextjs/server'

// Fakes minimos — solo los campos que resolveVerifiedEmail realmente lee.
function fakeEmail(emailAddress: string, status: 'verified' | 'unverified' | null) {
  return { emailAddress, verification: status ? { status } : null }
}

function fakeUser(overrides: { primaryEmailAddress?: unknown; emailAddresses?: unknown[] }): User {
  return {
    primaryEmailAddress: overrides.primaryEmailAddress ?? null,
    emailAddresses: overrides.emailAddresses ?? [],
  } as unknown as User
}

describe('resolveVerifiedEmail', () => {
  it('devuelve undefined si no hay usuario', () => {
    expect(resolveVerifiedEmail(null)).toBeUndefined()
    expect(resolveVerifiedEmail(undefined)).toBeUndefined()
  })

  it('usa primaryEmailAddress cuando esta verificada', () => {
    const user = fakeUser({ primaryEmailAddress: fakeEmail('admin@example.com', 'verified') })
    expect(resolveVerifiedEmail(user)).toBe('admin@example.com')
  })

  it('NO usa primaryEmailAddress si no esta verificada, aunque exista', () => {
    // Este es exactamente el caso que corrige el hallazgo de seguridad: antes
    // se usaba primaryEmailAddress sin chequear verification.status.
    const user = fakeUser({
      primaryEmailAddress: fakeEmail('sin-verificar@example.com', 'unverified'),
      emailAddresses: [
        fakeEmail('sin-verificar@example.com', 'unverified'),
        fakeEmail('verificada@example.com', 'verified'),
      ],
    })
    expect(resolveVerifiedEmail(user)).toBe('verificada@example.com')
  })

  it('devuelve undefined si ninguna direccion esta verificada — falla cerrado', () => {
    const user = fakeUser({
      primaryEmailAddress: fakeEmail('sin-verificar@example.com', 'unverified'),
      emailAddresses: [fakeEmail('sin-verificar@example.com', 'unverified')],
    })
    expect(resolveVerifiedEmail(user)).toBeUndefined()
  })

  it('ignora primaryEmailAddress null y busca en emailAddresses', () => {
    const user = fakeUser({
      primaryEmailAddress: null,
      emailAddresses: [fakeEmail('secundaria-verificada@example.com', 'verified')],
    })
    expect(resolveVerifiedEmail(user)).toBe('secundaria-verificada@example.com')
  })
})
