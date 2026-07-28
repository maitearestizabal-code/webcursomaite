import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { signBunnyToken, buildBunnyEmbedUrl } from '@/lib/bunny'

describe('signBunnyToken', () => {
  it('concatena key + videoId + expiration, en ese orden, antes de aplicar SHA256 hex', () => {
    const key = 'test-security-key'
    const videoId = 'a1b2c3d4-0000-0000-0000-000000000000'
    const expires = 1700000000

    const expected = createHash('sha256')
      .update(key + videoId + String(expires))
      .digest('hex')

    expect(signBunnyToken(key, videoId, expires)).toBe(expected)
  })

  it('produce un hex de 64 caracteres', () => {
    const token = signBunnyToken('k', 'v', 123)
    expect(token).toMatch(/^[0-9a-f]{64}$/)
  })

  it('cambia el token si cambia cualquiera de los tres campos', () => {
    const base = signBunnyToken('key', 'video', 1000)
    expect(signBunnyToken('other-key', 'video', 1000)).not.toBe(base)
    expect(signBunnyToken('key', 'other-video', 1000)).not.toBe(base)
    expect(signBunnyToken('key', 'video', 2000)).not.toBe(base)
  })
})

describe('buildBunnyEmbedUrl', () => {
  it('arma la URL del embed con libraryId, videoId, token y expires', () => {
    const { embedUrl, expiresAtUnixSeconds } = buildBunnyEmbedUrl({
      libraryId: '759',
      videoId: 'eb1c4f77-0cda-46be-b47d-1118ad7c2ffe',
      tokenAuthKey: 'secret',
      nowUnixSeconds: 1000,
      ttlSeconds: 100,
    })

    expect(expiresAtUnixSeconds).toBe(1100)
    expect(embedUrl).toBe(
      `https://iframe.mediadelivery.net/embed/759/eb1c4f77-0cda-46be-b47d-1118ad7c2ffe?token=${signToken('secret', 'eb1c4f77-0cda-46be-b47d-1118ad7c2ffe', 1100)}&expires=1100`
    )
  })

  it('usa 4 horas de expiracion por defecto', () => {
    const { expiresAtUnixSeconds } = buildBunnyEmbedUrl({
      libraryId: '1',
      videoId: 'v',
      tokenAuthKey: 'k',
      nowUnixSeconds: 0,
    })
    expect(expiresAtUnixSeconds).toBe(4 * 60 * 60)
  })
})

function signToken(key: string, videoId: string, expires: number): string {
  return createHash('sha256').update(key + videoId + String(expires)).digest('hex')
}
