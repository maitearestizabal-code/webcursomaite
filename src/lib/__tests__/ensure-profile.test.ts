import { describe, expect, it } from 'vitest'
import { ensureProfile } from '@/lib/ensure-profile'
import type { ProfilesRepo } from '@/lib/repositories/profiles-repo'
import type { Profile } from '@/lib/supabase/types'

let nextId = 1

/**
 * Fake en memoria que respeta las mismas restricciones UNIQUE que el
 * schema real (clerk_user_id, email), para poder simular la carrera que
 * ensureProfile resuelve via "conflict" (spec, seccion 2.3).
 */
function createFakeRepo(seed: Profile[] = []): ProfilesRepo {
  const rows = [...seed]

  return {
    async findById(id) {
      return rows.find((r) => r.id === id) ?? null
    },
    async findByClerkUserId(clerkUserId) {
      return rows.find((r) => r.clerk_user_id === clerkUserId) ?? null
    },
    async findByEmail(email) {
      return rows.find((r) => r.email === email) ?? null
    },
    async insertProfile({ clerkUserId, email, fullName }) {
      if (rows.some((r) => r.email === email)) return { conflict: true }
      if (clerkUserId && rows.some((r) => r.clerk_user_id === clerkUserId)) {
        return { conflict: true }
      }
      const row: Profile = {
        id: String(nextId++),
        clerk_user_id: clerkUserId,
        email,
        full_name: fullName,
        created_at: new Date(0).toISOString(),
        updated_at: new Date(0).toISOString(),
      }
      rows.push(row)
      return row
    },
    async updateProfile(id, changes) {
      const row = rows.find((r) => r.id === id)
      if (!row) throw new Error('not found')
      if (
        changes.clerk_user_id &&
        rows.some((r) => r.id !== id && r.clerk_user_id === changes.clerk_user_id)
      ) {
        return { conflict: true }
      }
      Object.assign(row, changes)
      return row
    },
    async findOrCreateByEmail(email) {
      const existing = rows.find((r) => r.email === email)
      if (existing) return existing
      const row: Profile = {
        id: String(nextId++),
        clerk_user_id: null,
        email,
        full_name: null,
        created_at: new Date(0).toISOString(),
        updated_at: new Date(0).toISOString(),
      }
      rows.push(row)
      return row
    },
  }
}

describe('ensureProfile', () => {
  it('crea un perfil nuevo cuando no existe ni por clerk_user_id ni por email', async () => {
    const repo = createFakeRepo()

    const profile = await ensureProfile(
      { clerkUserId: 'user_1', email: 'nueva@example.com', fullName: 'Nueva' },
      repo
    )

    expect(profile.clerk_user_id).toBe('user_1')
    expect(profile.email).toBe('nueva@example.com')
  })

  it('adjunta el clerk_user_id a un perfil en la sombra creado por el admin (existe por email)', async () => {
    const repo = createFakeRepo([
      {
        id: 'p1',
        clerk_user_id: null,
        email: 'alumna@example.com',
        full_name: null,
        created_at: '',
        updated_at: '',
      },
    ])

    const profile = await ensureProfile(
      { clerkUserId: 'user_2', email: 'alumna@example.com', fullName: 'Alumna' },
      repo
    )

    expect(profile.id).toBe('p1')
    expect(profile.clerk_user_id).toBe('user_2')
    expect(profile.full_name).toBe('Alumna')
  })

  it('refresca email y nombre cuando el perfil ya existe por clerk_user_id y cambiaron', async () => {
    const repo = createFakeRepo([
      {
        id: 'p1',
        clerk_user_id: 'user_3',
        email: 'vieja@example.com',
        full_name: 'Nombre viejo',
        created_at: '',
        updated_at: '',
      },
    ])

    const profile = await ensureProfile(
      { clerkUserId: 'user_3', email: 'nueva-direccion@example.com', fullName: 'Nombre nuevo' },
      repo
    )

    expect(profile.email).toBe('nueva-direccion@example.com')
    expect(profile.full_name).toBe('Nombre nuevo')
  })

  it('no hace ninguna escritura si el perfil ya existe y nada cambio', async () => {
    const repo = createFakeRepo([
      {
        id: 'p1',
        clerk_user_id: 'user_4',
        email: 'igual@example.com',
        full_name: 'Igual',
        created_at: '',
        updated_at: '',
      },
    ])
    let updateCalls = 0
    const spiedRepo: ProfilesRepo = {
      ...repo,
      updateProfile: async (...args) => {
        updateCalls++
        return repo.updateProfile(...args)
      },
    }

    await ensureProfile(
      { clerkUserId: 'user_4', email: 'igual@example.com', fullName: 'Igual' },
      spiedRepo
    )

    expect(updateCalls).toBe(0)
  })

  it('resuelve la carrera: si insertProfile choca por email ya tomado por otro request, relee por clerk_user_id', async () => {
    const raceWinner: Profile = {
      id: 'p-race',
      clerk_user_id: 'user_5',
      email: 'carrera@example.com',
      full_name: 'Ganador de la carrera',
      created_at: '',
      updated_at: '',
    }

    let insertAttempted = false
    const repo = createFakeRepo()
    const racyRepo: ProfilesRepo = {
      ...repo,
      async findByClerkUserId(clerkUserId) {
        if (insertAttempted) return raceWinner
        return repo.findByClerkUserId(clerkUserId)
      },
      async insertProfile() {
        insertAttempted = true
        return { conflict: true }
      },
    }

    const profile = await ensureProfile(
      { clerkUserId: 'user_5', email: 'carrera@example.com', fullName: 'Perdedor' },
      racyRepo
    )

    expect(profile).toBe(raceWinner)
  })
})
