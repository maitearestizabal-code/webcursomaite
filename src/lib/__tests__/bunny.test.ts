import { describe, expect, it, vi, afterEach } from 'vitest'
import { createHash } from 'node:crypto'
import {
  signBunnyToken,
  buildBunnyEmbedUrl,
  signBunnyUploadAuthorization,
  createBunnyUploadAuthorization,
} from '@/lib/bunny'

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

describe('signBunnyUploadAuthorization', () => {
  it('concatena libraryId + apiKey + expiration + videoId, en ese orden, antes de SHA256 hex', () => {
    const libraryId = '721441'
    const apiKey = 'test-api-key'
    const videoId = 'a1b2c3d4-0000-0000-0000-000000000000'
    const expires = 1700000000

    const expected = createHash('sha256')
      .update(libraryId + apiKey + String(expires) + videoId)
      .digest('hex')

    expect(signBunnyUploadAuthorization(libraryId, apiKey, videoId, expires)).toBe(expected)
  })

  it('produce un hex de 64 caracteres', () => {
    expect(signBunnyUploadAuthorization('1', 'k', 'v', 123)).toMatch(/^[0-9a-f]{64}$/)
  })

  it('cambia la firma si cambia cualquiera de los cuatro campos', () => {
    const base = signBunnyUploadAuthorization('lib', 'key', 'video', 1000)
    expect(signBunnyUploadAuthorization('other-lib', 'key', 'video', 1000)).not.toBe(base)
    expect(signBunnyUploadAuthorization('lib', 'other-key', 'video', 1000)).not.toBe(base)
    expect(signBunnyUploadAuthorization('lib', 'key', 'other-video', 1000)).not.toBe(base)
    expect(signBunnyUploadAuthorization('lib', 'key', 'video', 2000)).not.toBe(base)
  })
})

describe('createBunnyUploadAuthorization', () => {
  const ORIGINAL_ENV = { ...process.env }

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV }
    vi.unstubAllGlobals()
  })

  it('crea el video en Bunny y firma la autorizacion con expiracion de 24 horas', async () => {
    process.env.BUNNY_STREAM_LIBRARY_ID = '721441'
    process.env.BUNNY_STREAM_API_KEY = 'test-api-key'

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ guid: 'video-guid-123' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await createBunnyUploadAuthorization('Leccion 1', () => 1000)

    expect(fetchMock).toHaveBeenCalledWith(
      'https://video.bunnycdn.com/library/721441/videos',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ AccessKey: 'test-api-key' }),
      })
    )
    expect(result).toEqual({
      videoId: 'video-guid-123',
      libraryId: '721441',
      expirationTime: 1000 + 24 * 60 * 60,
      signature: signBunnyUploadAuthorization('721441', 'test-api-key', 'video-guid-123', 1000 + 24 * 60 * 60),
    })
  })

  it('lanza un error legible si Bunny responde con un error al crear el video', async () => {
    process.env.BUNNY_STREAM_LIBRARY_ID = '721441'
    process.env.BUNNY_STREAM_API_KEY = 'test-api-key'

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => 'no autorizado' })
    )

    await expect(createBunnyUploadAuthorization('Leccion 1')).rejects.toThrow(/401/)
  })
})
