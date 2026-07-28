import type { Metadata, Viewport } from 'next'
import { Nunito_Sans, Varela_Round } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import './globals.css'

const nunitoSans = Nunito_Sans({
  variable: '--font-nunito-sans',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
})

const varelaRound = Varela_Round({
  variable: '--font-varela-round',
  subsets: ['latin'],
  weight: '400',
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
      <html lang="es" className={`${nunitoSans.variable} ${varelaRound.variable}`}>
        <body>{children}</body>
      </html>
    </ClerkProvider>
  )
}
