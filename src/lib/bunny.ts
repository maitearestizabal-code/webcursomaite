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

export interface BunnyUploadEnv {
  libraryId: string
  apiKey: string
}

export function getBunnyUploadEnv(): BunnyUploadEnv {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID
  const apiKey = process.env.BUNNY_STREAM_API_KEY

  if (!libraryId || !apiKey) {
    throw new Error(
      'Faltan BUNNY_STREAM_LIBRARY_ID o BUNNY_STREAM_API_KEY. Revisa .env.example.'
    )
  }

  return { libraryId, apiKey }
}

const ONE_HOUR_IN_SECONDS = 60 * 60
const UPLOAD_AUTHORIZATION_TTL_SECONDS = 24 * ONE_HOUR_IN_SECONDS

/**
 * Firma una autorizacion de subida TUS (protocolo resumible de Bunny Stream,
 * https://docs.bunny.net/stream/tus-resumable-uploads). Algoritmo documentado:
 *   SHA256_HEX(library_id + api_key + expiration_time + video_id)
 * Se firma server-side para nunca exponer BUNNY_STREAM_API_KEY al navegador —
 * la firma resultante es de un solo uso (atada a un videoId) y vence en 24h,
 * asi que exponerla no filtra la API key real.
 */
export function signBunnyUploadAuthorization(
  libraryId: string,
  apiKey: string,
  videoId: string,
  expirationTimeUnixSeconds: number
): string {
  return createHash('sha256')
    .update(libraryId + apiKey + String(expirationTimeUnixSeconds) + videoId)
    .digest('hex')
}

export interface BunnyUploadAuthorization {
  videoId: string
  libraryId: string
  expirationTime: number
  signature: string
}

/**
 * Crea el objeto de video en Bunny (paso 1 de TUS) y firma la autorizacion de
 * subida (paso 2). El navegador usa el resultado para subir el archivo
 * directo a Bunny via tus-js-client, sin que el archivo pase por nuestro
 * servidor — evita el limite de duracion de las funciones serverless de
 * Vercel, que cortaria una subida de video real.
 */
export async function createBunnyUploadAuthorization(
  title: string,
  now: () => number = () => Math.floor(Date.now() / 1000)
): Promise<BunnyUploadAuthorization> {
  const { libraryId, apiKey } = getBunnyUploadEnv()

  const createRes = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      AccessKey: apiKey,
    },
    body: JSON.stringify({ title }),
  })
  if (!createRes.ok) {
    const errorBody = await createRes.text()
    throw new Error(`Bunny respondio ${createRes.status} al crear el video: ${errorBody}`)
  }
  const created = (await createRes.json()) as { guid: string }

  const expirationTime = now() + UPLOAD_AUTHORIZATION_TTL_SECONDS
  const signature = signBunnyUploadAuthorization(
    libraryId,
    apiKey,
    created.guid,
    expirationTime
  )

  return { videoId: created.guid, libraryId, expirationTime, signature }
}
