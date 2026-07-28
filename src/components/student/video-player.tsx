interface VideoPlayerProps {
  embedUrl: string
  title: string
}

/**
 * Client component puro (spec, seccion 3.4): recibe una embedUrl ya firmada
 * y la renderiza. No hace fetch propio ni maneja 401/403 — esos estados ya
 * se resolvieron en el Server Component antes de decidir si esto se monta.
 */
export function VideoPlayer({ embedUrl, title }: VideoPlayerProps) {
  return (
    <div className="video-player-wrap">
      <iframe
        src={embedUrl}
        title={title}
        loading="lazy"
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
        allowFullScreen
      />
    </div>
  )
}
