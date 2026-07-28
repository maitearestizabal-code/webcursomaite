interface Benefit {
  color: string
  path: React.ReactNode
  title: string
  description: string
  delay: string
}

const BENEFITS: Benefit[] = [
  {
    color: '#EC4899',
    path: (
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    ),
    title: 'Reduce dolores del embarazo',
    description:
      'Rutinas de movilidad y stretching que alivian la tensión lumbar, pélvica y de cadera.',
    delay: '0s',
  },
  {
    color: '#8B5CF6',
    path: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </>
    ),
    title: 'Mejor respiración en el parto',
    description:
      'Técnicas de respiración consciente que se convierten en tu mayor herramienta durante el trabajo de parto.',
    delay: '.07s',
  },
  {
    color: '#EC4899',
    path: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    title: 'Previene la diástasis abdominal',
    description:
      'Ejercicios de core profundo que protegen la línea alba y preparan el abdomen para el posparto.',
    delay: '.14s',
  },
  {
    color: '#8B5CF6',
    path: (
      <>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </>
    ),
    title: 'Protege el suelo pélvico',
    description:
      'Trabajo específico para mantener la funcionalidad del suelo pélvico durante y después del embarazo.',
    delay: '.21s',
  },
  {
    color: '#EC4899',
    path: (
      <>
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </>
    ),
    title: 'Mejor calidad de sueño',
    description:
      'El movimiento consciente reduce el cortisol y prepara tu cuerpo para un descanso profundo y reparador.',
    delay: '.28s',
  },
  {
    color: '#8B5CF6',
    path: (
      <>
        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
        <polyline points="17 6 23 6 23 12" />
      </>
    ),
    title: 'Recuperación posparto más rápida',
    description:
      'Una mamá que llega fuerte al parto se recupera antes y vuelve al movimiento con mayor facilidad.',
    delay: '.35s',
  },
  {
    color: '#EC4899',
    path: (
      <>
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="3" />
        <line x1="12" y1="21" x2="12" y2="23" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
        <line x1="1" y1="12" x2="3" y2="12" />
        <line x1="21" y1="12" x2="23" y2="12" />
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
      </>
    ),
    title: 'Más energía durante el día',
    description:
      'El ejercicio prenatal regular combate la fatiga y te da vitalidad para disfrutar cada etapa del embarazo.',
    delay: '.42s',
  },
]

export function Benefits() {
  return (
    <section id="benefits">
      <div className="container">
        <div className="header fade-up">
          <div className="tag" style={{ marginBottom: '12px' }}>
            Beneficios
          </div>
          <h2 className="section-title">Lo que vas a lograr en pocas semanas</h2>
          <p className="section-sub" style={{ margin: '0 auto' }}>
            Cada rutina está diseñada para proteger tu cuerpo, prepararte para el parto y darte
            energía real durante el embarazo.
          </p>
        </div>

        <div className="benefits-grid">
          {BENEFITS.map((benefit) => (
            <div
              className="benefit-card fade-up"
              style={{ transitionDelay: benefit.delay }}
              key={benefit.title}
            >
              <div className="benefit-icon">
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={benefit.color}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {benefit.path}
                </svg>
              </div>
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
