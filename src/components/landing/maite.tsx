const CREDENTIALS = [
  { label: 'Especialista prenatal', color: 'var(--primary)' },
  { label: 'Experta en posparto', color: 'var(--accent)' },
  { label: 'Mamá', color: 'var(--primary)' },
  { label: 'Acceso mensual', color: 'var(--accent)' },
]

export function Maite() {
  return (
    <section id="maite">
      <div className="container">
        <div className="maite-grid">
          <div className="maite-avatar-wrap fade-up">
            <div className="maite-photo">
              <picture>
                <source srcSet="/uploads/HERO.webp" type="image/webp" />
                <img
                  src="/uploads/HERO-opt.jpg"
                  alt="Maite Arestizabal — entrenadora prenatal y posparto"
                  width={800}
                  height={1066}
                  loading="lazy"
                  decoding="async"
                />
              </picture>
            </div>
          </div>
          <div className="maite-info fade-up" style={{ transitionDelay: '.12s' }}>
            <div className="tag">Tu entrenadora</div>
            <h2>Hola, soy Maite Arestizabal</h2>
            <p>
              Soy especialista en entrenamiento para el embarazo y el posparto, y también soy
              mamá. Llevo años acompañando a embarazadas a moverse con seguridad, confianza y amor
              propio durante una de las etapas más transformadoras de su vida.
            </p>
            <p>
              Sé lo confusa que puede ser la información que hay por ahí. Por eso creé este
              programa: una guía profesional, adaptada trimestre a trimestre, para que tú no
              tengas que adivinar nada — solo moverte con tranquilidad.
            </p>
            <div className="maite-credentials">
              {CREDENTIALS.map((cred) => (
                <div className="maite-cred" key={cred.label}>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={cred.color}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  {cred.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
