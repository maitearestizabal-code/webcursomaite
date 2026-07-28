import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { VideoPlayer } from '@/components/student/video-player'

describe('VideoPlayer', () => {
  it('renderiza un iframe con la embedUrl recibida', () => {
    render(
      <VideoPlayer
        embedUrl="https://iframe.mediadelivery.net/embed/1/video-abc?token=x&expires=1"
        title="Bienvenida"
      />
    )

    const iframe = screen.getByTitle('Bienvenida')
    expect(iframe.tagName).toBe('IFRAME')
    expect(iframe).toHaveAttribute(
      'src',
      'https://iframe.mediadelivery.net/embed/1/video-abc?token=x&expires=1'
    )
  })
})
