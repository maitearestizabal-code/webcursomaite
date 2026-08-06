import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VideoUploader } from '@/components/admin/video-uploader'

const requestUploadAuthorizationAction = vi.fn()
const createLessonAction = vi.fn()
vi.mock('@/lib/admin/content-actions', () => ({
  requestUploadAuthorizationAction: (...args: unknown[]) => requestUploadAuthorizationAction(...args),
  createLessonAction: (...args: unknown[]) => createLessonAction(...args),
}))

interface CapturedUploadOptions {
  headers: Record<string, string>
  metadata: Record<string, string>
  fingerprint: (file: File, options: { endpoint: string }) => Promise<string>
  removeFingerprintOnSuccess?: boolean
  onSuccess?: () => void
  onError?: (error: Error) => void
  onProgress?: (bytesUploaded: number, bytesTotal: number) => void
}

let capturedOptions: CapturedUploadOptions | null = null
let findPreviousUploadsImpl: () => Promise<unknown[]> = () => Promise.resolve([])

vi.mock('tus-js-client', () => ({
  Upload: class MockUpload {
    constructor(
      public file: File,
      public options: CapturedUploadOptions
    ) {
      capturedOptions = options
    }
    findPreviousUploads() {
      return findPreviousUploadsImpl()
    }
    resumeFromPreviousUpload() {}
    start() {}
  },
}))

const AUTHORIZATION = {
  videoId: 'video-guid-123',
  libraryId: '721441',
  expirationTime: 1785999999,
  signature: 'firma-de-prueba',
}

function makeVideoFile(name = 'clase-1.mp4'): File {
  return new File(['contenido de video simulado'], name, { type: 'video/mp4' })
}

beforeEach(() => {
  vi.resetAllMocks()
  capturedOptions = null
  findPreviousUploadsImpl = () => Promise.resolve([])
  requestUploadAuthorizationAction.mockResolvedValue({ ok: true, authorization: AUTHORIZATION })
})

describe('VideoUploader', () => {
  it('el dropzone es alcanzable por teclado (tabIndex, role=button) y tiene un nombre accesible', () => {
    render(<VideoUploader moduleId="module-1" onLessonCreated={vi.fn()} />)

    const dropzone = screen.getByRole('button', { name: /Elegir o arrastrar un archivo de video/ })
    expect(dropzone).toHaveAttribute('tabIndex', '0')
  })

  it('no inicia la subida si no hay titulo, y no llama a requestUploadAuthorizationAction', async () => {
    const user = userEvent.setup()
    render(<VideoUploader moduleId="module-1" onLessonCreated={vi.fn()} />)

    const fileInput = screen.getByTestId('video-file-input')
    await user.upload(fileInput, makeVideoFile())

    expect(await screen.findByText(/Ponle un título a la lección/)).toBeInTheDocument()
    expect(requestUploadAuthorizationAction).not.toHaveBeenCalled()
  })

  it('pide la autorizacion y arma los headers de TUS con el videoId/firma devueltos', async () => {
    const user = userEvent.setup()
    render(<VideoUploader moduleId="module-1" onLessonCreated={vi.fn()} />)

    await user.type(screen.getByLabelText('Título de la lección'), 'Bienvenida al programa')
    await user.upload(screen.getByTestId('video-file-input'), makeVideoFile())

    expect(requestUploadAuthorizationAction).toHaveBeenCalledWith('Bienvenida al programa')
    expect(capturedOptions?.headers).toEqual({
      AuthorizationSignature: AUTHORIZATION.signature,
      AuthorizationExpire: String(AUTHORIZATION.expirationTime),
      VideoId: AUTHORIZATION.videoId,
      LibraryId: AUTHORIZATION.libraryId,
    })
    // removeFingerprintOnSuccess=true (correccion post-revision): sin esto,
    // subir el mismo archivo de nuevo deja resumes viejos acumulandose.
    expect(capturedOptions?.removeFingerprintOnSuccess).toBe(true)
  })

  it('el fingerprint incluye el videoId — dos subidas del mismo archivo con videos distintos no comparten resume', async () => {
    const user = userEvent.setup()
    render(<VideoUploader moduleId="module-1" onLessonCreated={vi.fn()} />)

    await user.type(screen.getByLabelText('Título de la lección'), 'Lección A')
    const file = makeVideoFile('mismo-archivo.mp4')
    await user.upload(screen.getByTestId('video-file-input'), file)

    const fingerprint = await capturedOptions?.fingerprint(file, { endpoint: 'https://video.bunnycdn.com/tusupload' })
    expect(fingerprint).toContain(AUTHORIZATION.videoId)
  })

  it('muestra el mensaje de error si Bunny rechaza la autorizacion de subida', async () => {
    requestUploadAuthorizationAction.mockResolvedValue({ ok: false, message: 'No se pudo iniciar la subida a Bunny.' })
    const user = userEvent.setup()
    render(<VideoUploader moduleId="module-1" onLessonCreated={vi.fn()} />)

    await user.type(screen.getByLabelText('Título de la lección'), 'Lección A')
    await user.upload(screen.getByTestId('video-file-input'), makeVideoFile())

    expect(await screen.findByText('No se pudo iniciar la subida a Bunny.')).toBeInTheDocument()
  })

  it('si findPreviousUploads() rechaza, muestra un error en vez de quedar trabado en "Subiendo…" (correccion post-revision)', async () => {
    findPreviousUploadsImpl = () => Promise.reject(new Error('storage bloqueado'))
    const user = userEvent.setup()
    render(<VideoUploader moduleId="module-1" onLessonCreated={vi.fn()} />)

    await user.type(screen.getByLabelText('Título de la lección'), 'Lección A')
    await user.upload(screen.getByTestId('video-file-input'), makeVideoFile())

    expect(await screen.findByText(/No se pudo iniciar la subida: storage bloqueado/)).toBeInTheDocument()
  })

  it('al completar la subida (onSuccess), crea la leccion y avisa via onLessonCreated', async () => {
    createLessonAction.mockResolvedValue({ ok: true })
    const onLessonCreated = vi.fn()
    const user = userEvent.setup()
    render(<VideoUploader moduleId="module-1" onLessonCreated={onLessonCreated} />)

    await user.type(screen.getByLabelText('Título de la lección'), 'Lección final')
    await user.upload(screen.getByTestId('video-file-input'), makeVideoFile())

    // Simula que tus-js-client termino la subida real.
    await capturedOptions?.onSuccess?.()

    expect(createLessonAction).toHaveBeenCalled()
    const formData = createLessonAction.mock.calls[0][0] as FormData
    expect(formData.get('moduleId')).toBe('module-1')
    expect(formData.get('title')).toBe('Lección final')
    expect(formData.get('bunnyVideoId')).toBe(AUTHORIZATION.videoId)
    expect(onLessonCreated).toHaveBeenCalled()
    expect(await screen.findByText(/Lección creada/)).toBeInTheDocument()
  })

  it('si createLessonAction falla despues de subir el video, muestra el error y NO llama onLessonCreated', async () => {
    createLessonAction.mockResolvedValue({ ok: false, message: 'No se pudo guardar la lección.' })
    const onLessonCreated = vi.fn()
    const user = userEvent.setup()
    render(<VideoUploader moduleId="module-1" onLessonCreated={onLessonCreated} />)

    await user.type(screen.getByLabelText('Título de la lección'), 'Lección final')
    await user.upload(screen.getByTestId('video-file-input'), makeVideoFile())
    await capturedOptions?.onSuccess?.()

    expect(await screen.findByText('No se pudo guardar la lección.')).toBeInTheDocument()
    expect(onLessonCreated).not.toHaveBeenCalled()
  })
})
