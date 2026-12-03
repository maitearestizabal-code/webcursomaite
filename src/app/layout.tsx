import type { Metadata, Viewport } from 'next'
import { Manrope } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import './globals.css'
import './cinematic.css'

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL('https://curso.maitenmovimiento.cl'),
  title: 'Maternidad en Movimiento · Maite Arestizabal',
  description:
    'Programa de entrenamiento prenatal adaptado a cada trimestre. Entrena 20 minutos al día desde casa, sin equipamiento. Diseñado por Maite Arestizabal, especialista prenatal.',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  manifest: '/site.webmanifest',
  other: {
    'facebook-domain-verification': 'jbt338bvyrylo9rn4zlmfgiye27gyv',
  },
}

// metadata.themeColor esta deprecado desde Next 13.2 a favor de un export
// "viewport" aparte (ver node_modules/next/dist/docs/.../generate-viewport.md).
export const viewport: Viewport = {
  themeColor: '#8734AA',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ClerkProvider>
      <html lang="es" className={manrope.variable}>
        <body>{children}</body>
      </html>
    </ClerkProvider>
  )
}
