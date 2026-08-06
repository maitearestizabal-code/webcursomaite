import { describe, expect, it, afterEach } from 'vitest'
import {
  isMercadoPagoConfigured,
  resolveAutoRecurringSchedule,
  encodeExternalReference,
  decodeExternalReference,
} from '@/lib/mercadopago'

describe('isMercadoPagoConfigured', () => {
  const ORIGINAL_ENV = { ...process.env }
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV }
  })

  it('es false sin MERCADOPAGO_ACCESS_TOKEN configurado', () => {
    delete process.env.MERCADOPAGO_ACCESS_TOKEN
    expect(isMercadoPagoConfigured()).toBe(false)
  })

  it('es true con MERCADOPAGO_ACCESS_TOKEN configurado', () => {
    process.env.MERCADOPAGO_ACCESS_TOKEN = 'TEST-token'
    expect(isMercadoPagoConfigured()).toBe(true)
  })
})

describe('resolveAutoRecurringSchedule', () => {
  it('mapea "monthly" a 1 mes', () => {
    expect(resolveAutoRecurringSchedule({ billing_interval: 'monthly', interval_months: null })).toEqual({
      frequency: 1,
      frequencyType: 'months',
    })
  })

  it('mapea "yearly" a 12 meses (MercadoPago no soporta frequency_type "years")', () => {
    expect(resolveAutoRecurringSchedule({ billing_interval: 'yearly', interval_months: null })).toEqual({
      frequency: 12,
      frequencyType: 'months',
    })
  })

  it('mapea "custom" al interval_months del plan', () => {
    expect(resolveAutoRecurringSchedule({ billing_interval: 'custom', interval_months: 3 })).toEqual({
      frequency: 3,
      frequencyType: 'months',
    })
  })

  it('lanza si "custom" no trae interval_months', () => {
    expect(() =>
      resolveAutoRecurringSchedule({ billing_interval: 'custom', interval_months: null })
    ).toThrow(/interval_months/)
  })

  it('lanza si se llama con "one_time" (ese tipo usa Preference, no PreApproval)', () => {
    expect(() =>
      resolveAutoRecurringSchedule({ billing_interval: 'one_time', interval_months: null })
    ).toThrow(/one_time/)
  })
})

// Correccion post-revision (spec, seccion 4.5): el webhook debe resolver el
// perfil por ID, nunca por payer_email — estas dos funciones son el
// mecanismo que hace eso posible.
describe('encodeExternalReference / decodeExternalReference', () => {
  it('decodifica exactamente el plan.id y profile.id codificados', () => {
    const encoded = encodeExternalReference('plan-abc', 'profile-xyz')
    expect(decodeExternalReference(encoded)).toEqual({ planId: 'plan-abc', profileId: 'profile-xyz' })
  })

  it('devuelve null para un string vacio o null', () => {
    expect(decodeExternalReference(null)).toBeNull()
    expect(decodeExternalReference('')).toBeNull()
  })

  it('devuelve null para el formato viejo (solo plan.id, sin separador)', () => {
    // Esto es exactamente el bug que se corrigio: el formato anterior solo
    // llevaba plan.id. decodeExternalReference debe rechazarlo explicitamente
    // en vez de intentar adivinar un profileId que no existe.
    expect(decodeExternalReference('plan-abc')).toBeNull()
  })

  it('devuelve null si falta cualquiera de las dos partes', () => {
    expect(decodeExternalReference('plan-abc|')).toBeNull()
    expect(decodeExternalReference('|profile-xyz')).toBeNull()
  })
})
