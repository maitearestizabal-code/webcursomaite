import type { Metadata } from 'next'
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
