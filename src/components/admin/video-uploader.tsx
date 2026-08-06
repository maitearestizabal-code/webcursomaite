'use client'

import { useId, useRef, useState } from 'react'
import * as tus from 'tus-js-client'
import { requestUploadAuthorizationAction, createLessonAction } from '@/lib/admin/content-actions'

const BUNNY_TUS_ENDPOINT = 'https://video.bunnycdn.com/tusupload'

interface VideoUploaderProps {
  moduleId: string
  onLessonCreated: () => void
}

type UploadState =
  | { phase: 'idle' }
  | { phase: 'uploading'; percent: number }
  | { phase: 'saving' }
  | { phase: 'error'; message: string }
  | { phase: 'done' }

/**
 * Sube un video directo desde el navegador a Bunny Stream via TUS (spec,
 * seccion 3.3) — el archivo NUNCA pasa por nuestro servidor, asi que no hay
 * limite de duracion de funcion serverless que lo pueda cortar. El servidor
 * solo firma la autorizacion (requestUploadAuthorizationAction) antes de que
 * empiece la subida.
 */
export function VideoUploader({ moduleId, onLessonCreated }: VideoUploaderProps) {
  const [title, setTitle] = useState('')
  const [state, setState] = useState<UploadState>({ phase: 'idle' })
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const titleInputId = useId()

  async function handleFile(file: File) {
    const lessonTitle = title.trim()
    if (!lessonTitle) {
      setState({ phase: 'error', message: 'Ponle un título a la lección antes de subir el video.' })
      return
    }

    const authResult = await requestUploadAuthorizationAction(lessonTitle)
    if (!authResult.ok) {
      setState({ phase: 'error', message: authResult.message })
      return
    }
    const { videoId, libraryId, expirationTime, signature } = authResult.authorization

    setState({ phase: 'uploading', percent: 0 })

    const upload = new tus.Upload(file, {
      endpoint: BUNNY_TUS_ENDPOINT,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      // Correccion post-revision (revision adversarial confirmo el mecanismo
      // exacto leyendo node_modules/tus-js-client): el fingerprint por
      // defecto identifica una subida previa SOLO por nombre/tipo/tamaño del
      // archivo — nunca por videoId. Como cada handleFile() crea un video de
      // Bunny NUEVO con su propia firma de un solo uso, reintentar con el
      // MISMO archivo (tras una interrupcion, o al reusar el archivo en otra
      // lección) podia reanudar sobre la URL de un video viejo usando las
      // cabeceras de autorizacion del video nuevo. Incluir videoId en el
      // fingerprint hace que cada video tenga su propia entrada de resume,
      // nunca compartida entre videos distintos.
      fingerprint: async (fingerprintFile, options) => {
        return `tus-bunny-${fingerprintFile.name}-${fingerprintFile.size}-${fingerprintFile.lastModified}-${options.endpoint}-${videoId}`
      },
      // Limpia la entrada de localStorage al terminar — sin esto, subir el
      // mismo archivo de nuevo (ej. para otra leccion) deja resumes viejos
      // acumulandose indefinidamente.
      removeFingerprintOnSuccess: true,
      headers: {
        AuthorizationSignature: signature,
        AuthorizationExpire: String(expirationTime),
        VideoId: videoId,
        LibraryId: libraryId,
      },
      metadata: { filetype: file.type, title: lessonTitle },
      onError(error) {
        setState({ phase: 'error', message: `Falló la subida: ${error.message}` })
      },
      onProgress(bytesUploaded, bytesTotal) {
        setState({ phase: 'uploading', percent: Math.round((bytesUploaded / bytesTotal) * 100) })
      },
      onSuccess: async () => {
        setState({ phase: 'saving' })
        const form = new FormData()
        form.set('moduleId', moduleId)
        form.set('title', lessonTitle)
        form.set('bunnyVideoId', videoId)
        const result = await createLessonAction(form)
        if (!result.ok) {
          setState({ phase: 'error', message: result.message })
          return
        }
        setState({ phase: 'done' })
        setTitle('')
        onLessonCreated()
      },
    })

    // Correccion post-revision: sin este .catch(), si findPreviousUploads()
    // llega a rechazar (storage bloqueado por una extension, politica de
    // navegador, etc.) upload.start() nunca corre, ningun callback de
    // tus.Upload se dispara, y la UI queda trabada en "Subiendo… 0%" sin
    // ningun mensaje ni forma de reintentar salvo recargar la pagina.
    upload
      .findPreviousUploads()
      .then((previousUploads) => {
        if (previousUploads.length > 0) {
          upload.resumeFromPreviousUpload(previousUploads[0])
        }
        upload.start()
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error)
        setState({ phase: 'error', message: `No se pudo iniciar la subida: ${message}` })
      })
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDraggingOver(false)
    const file = event.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  function openFilePicker() {
    if (!isBusy) fileInputRef.current?.click()
  }

  function handleDropzoneKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    // El dropzone actua como un boton — Enter/Espacio deben activarlo igual
    // que un <button> nativo (correccion post-revision: antes solo
    // respondia a onClick, invisible para navegacion por teclado).
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openFilePicker()
    }
  }

  const isBusy = state.phase === 'uploading' || state.phase === 'saving'

  return (
    <div className="video-uploader">
      <label htmlFor={titleInputId} className="sr-only">
        Título de la lección
      </label>
      <input
        id={titleInputId}
        type="text"
        placeholder="Título de la lección"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={isBusy}
        className="video-uploader-title"
      />

      <div
        className={`video-dropzone${isDraggingOver ? ' is-dragging' : ''}${isBusy ? ' is-busy' : ''}`}
        role="button"
        tabIndex={isBusy ? -1 : 0}
        aria-disabled={isBusy}
        aria-label="Elegir o arrastrar un archivo de video para subir"
        onDragOver={(e) => {
          e.preventDefault()
          setIsDraggingOver(true)
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        onClick={openFilePicker}
        onKeyDown={handleDropzoneKeyDown}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-testid="video-file-input"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleFile(file)
            e.target.value = ''
          }}
        />

        {state.phase === 'idle' && (
          <p>
            <UploadIcon />
            Arrastra un video aquí o haz clic para elegirlo
          </p>
        )}
        {state.phase === 'uploading' && (
          <div className="video-upload-progress">
            <div className="video-upload-progress-bar" style={{ width: `${state.percent}%` }} />
            <span>Subiendo… {state.percent}%</span>
          </div>
        )}
        {state.phase === 'saving' && <p>Guardando la lección…</p>}
        {state.phase === 'done' && <p>✓ Lección creada. Puedes subir otro video.</p>}
        {state.phase === 'error' && <p className="video-upload-error">{state.message}</p>}
      </div>
    </div>
  )
}

function UploadIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 16V4M12 4l-4 4M12 4l4 4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
