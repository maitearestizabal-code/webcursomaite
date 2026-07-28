import type { Metadata } from 'next'
import Script from 'next/script'
import { SiteHeader } from '@/components/site-header'
import { Hero } from '@/components/landing/hero'
import { Incluye } from '@/components/landing/incluye'
import { ProofStrip } from '@/components/landing/proof-strip'
import { Benefits } from '@/components/landing/benefits'
import { Modules } from '@/components/landing/modules'
import { ForYou } from '@/components/landing/for-you'
import { Maite } from '@/components/landing/maite'
import { Pricing } from '@/components/landing/pricing'
import { FaqSection } from '@/components/landing/faq-section'
import { Footer } from '@/components/landing/footer'
import { FloatingCta } from '@/components/landing/floating-cta'
import { ScrollReveal } from '@/components/landing/scroll-reveal'

const OG_IMAGE = '/uploads/Seccion-opt.jpg'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://curso.maitenmovimiento.cl/',
  },
  openGraph: {
    title: 'Maternidad en Movimiento · Maite Arestizabal',
    description:
      'Llega al parto fuerte, ágil y sin miedo: entrenando 20 minutos al día desde tu casa. Programa prenatal por trimestres — $18.87 USD.',
    type: 'website',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Maternidad en Movimiento · Maite Arestizabal',
    description: 'Programa de entrenamiento prenatal por trimestres. 20 min al día desde casa. $18.87 USD.',
    images: [OG_IMAGE],
  },
}

const COURSE_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Course',
  name: 'Maternidad en Movimiento',
  description:
    'Programa de entrenamiento prenatal adaptado a cada trimestre. 20 minutos al día desde casa, sin equipamiento.',
  provider: {
    '@type': 'Person',
    name: 'Maite Arestizabal',
  },
  offers: {
    '@type': 'Offer',
    price: '18.87',
    priceCurrency: 'USD',
    availability: 'https://schema.org/InStock',
    category: 'Suscripción mensual',
  },
  hasCourseInstance: {
    '@type': 'CourseInstance',
    courseMode: 'online',
    courseWorkload: 'PT20M',
  },
  inLanguage: 'es',
}

const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: '¿Es seguro hacer ejercicio durante el embarazo?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          'Sí, siempre que sea un ejercicio diseñado específicamente para el embarazo y adaptado a tu trimestre. Este programa está creado por una especialista prenatal para ser 100% seguro. Si tienes dudas médicas, consulta a tu ginecólogo antes de comenzar.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Necesito equipamiento o ir al gimnasio?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          'No necesitas ningún equipamiento especial ni membresía de gimnasio. Todas las rutinas están diseñadas para hacerlas en casa, con una esterilla como único elemento opcional.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Cuánto tiempo duran las sesiones?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          'Cada sesión dura entre 15 y 25 minutos. El programa está pensado para mamás con agendas reales: 3 a 4 veces por semana es suficiente para ver resultados.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Puedo empezar en el tercer trimestre?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          'Sí. El programa está organizado por trimestres, por lo que puedes comenzar directamente desde el módulo correspondiente a tu etapa. Si estás en el tercer trimestre, el módulo 4 tiene todo lo que necesitas para prepararte para el parto.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Cómo accedo al programa tras el pago?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          'Una vez realizado el pago, recibirás un correo electrónico de Hotmart con tu acceso. El acceso es inmediato — podrás ver los contenidos cuando quieras durante tu suscripción mensual.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Qué pasa si no me convence?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          'Tienes 7 días desde la fecha de compra para solicitar un reembolso completo, sin preguntas. Escríbenos a maitenmovimiento@gmail.com y gestionamos la devolución de inmediato.',
      },
    },
  ],
}

const META_PIXEL_ID = '2064993137734600'

export default function LandingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(COURSE_JSON_LD) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }}
      />

      <div className="topbar">
        🎉 <strong>Oferta de Lanzamiento:</strong> 62% de descuento — solo por tiempo limitado
      </div>

      <SiteHeader />

      <main>
        <Hero />
        <Incluye />
        <ProofStrip />
        <Benefits />
        <Modules />
        <ForYou />
        <Maite />
        <Pricing />
        <FaqSection />
      </main>

      <Footer />
      <FloatingCta />
      <ScrollReveal />

      <Script id="meta-pixel" strategy="afterInteractive">
        {`
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window, document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '${META_PIXEL_ID}');
          fbq('track', 'PageView');
          fbq('track', 'ViewContent', {
            content_name: 'Maternidad en Movimiento',
            content_category: 'Curso prenatal',
            content_ids: ['curso-maternidad-movimiento'],
            content_type: 'product',
            value: 18.87,
            currency: 'USD'
          });
        `}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element -- pixel de 1x1 de Meta, no aplica next/image */}
        <img
          height={1}
          width={1}
          style={{ display: 'none' }}
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
    </>
  )
}
