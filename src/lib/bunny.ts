import 'server-only'
import { createHash } from 'node:crypto'

const FOUR_HOURS_IN_SECONDS = 4 * 60 * 60

/**
 * Firma un token de Bunny Stream (Embed View Token Authentication).
 * Algoritmo documentado en https://docs.bunny.net/stream/token-authentication:
 *   SHA256_HEX(token_security_key + video_id + expiration)
 * El orden de concatenacion importa y esta verificado contra el texto crudo
 * de esa pagina (no contra un resumen automatico, que en un intento previo
 * de investigacion resulto tener una clave de ejemplo no verificable).
 */
export function signBunnyToken(
  tokenAuthKey: string,
  videoId: string,
  expiresAtUnixSeconds: number
): string {
  return createHash('sha256')
    .update(tokenAuthKey + videoId + String(expiresAtUnixSeconds))
    .digest('hex')
}

export interface BunnyEmbedUrlInput {
  libraryId: string
  videoId: string
  tokenAuthKey: string
  /** Segundos desde epoch al momento de firmar. Inyectable para tests. */
  nowUnixSeconds: number
  ttlSeconds?: number
}

/**
 * Construye la URL firmada del embed de una leccion. La expiracion por
 * defecto es 4 horas (ver spec, seccion 3.1): comodamente mas larga que una
 * leccion (~20 min), para no cortar la reproduccion si la alumna pausa.
 */
export function buildBunnyEmbedUrl({
  libraryId,
  videoId,
  tokenAuthKey,
  nowUnixSeconds,
  ttlSeconds = FOUR_HOURS_IN_SECONDS,
}: BunnyEmbedUrlInput): { embedUrl: string; expiresAtUnixSeconds: number } {
  const expiresAtUnixSeconds = nowUnixSeconds + ttlSeconds
  const token = signBunnyToken(tokenAuthKey, videoId, expiresAtUnixSeconds)
  const embedUrl = `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}?token=${token}&expires=${expiresAtUnixSeconds}`
  return { embedUrl, expiresAtUnixSeconds }
}

export interface BunnyEnv {
  libraryId: string
  tokenAuthKey: string
}

export function getBunnyEnv(): BunnyEnv {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID
  const tokenAuthKey = process.env.BUNNY_STREAM_TOKEN_AUTH_KEY

  if (!libraryId || !tokenAuthKey) {
    throw new Error(
      'Faltan BUNNY_STREAM_LIBRARY_ID o BUNNY_STREAM_TOKEN_AUTH_KEY. Revisa .env.example.'
    )
  }

  return { libraryId, tokenAuthKey }
}
