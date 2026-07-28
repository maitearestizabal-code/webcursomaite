import { CheckIcon } from './check-icon'

export function Hero() {
  return (
    <section id="hero">
      <div className="container">
        <div className="hero-grid">
          <div className="fade-up">
            <div className="hero-badge">
              <span className="hero-badge-dot" />
              Programa Prenatal · Por trimestres
            </div>
            <h1 className="hero-h1">
              Llega al parto <em>fuerte, ágil y sin miedo:</em> entrenando 20 minutos al día
              desde tu casa
            </h1>
            <p className="hero-sub">
              Programa de entrenamiento prenatal adaptado a cada trimestre, diseñado
              especialmente para embarazadas que quieren vivir su maternidad en movimiento.
            </p>
            <div className="hero-ctas">
              <a href="#pricing" className="btn-primary">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
                Quiero empezar hoy · $18.87 USD
              </a>
            </div>
            <div className="hero-trust">
              <div className="hero-trust-item">
                <CheckIcon size={18} />
                Sin gimnasio
              </div>
              <div className="hero-trust-item">
                <CheckIcon size={18} />
                15–25 min por sesión
              </div>
              <div className="hero-trust-item">
                <CheckIcon size={18} />
                Garantía 7 días
              </div>
            </div>
          </div>

          <div className="hero-visual fade-up" style={{ transitionDelay: '.15s' }}>
            <picture>
              <source srcSet="/uploads/Seccion.webp" type="image/webp" />
              <img
                src="/uploads/Seccion-opt.jpg"
                alt="Embarazada entrenando — fuerte y activa"
                className="hero-img-secondary"
                width={1200}
                height={1600}
                fetchPriority="high"
              />
            </picture>
          </div>
        </div>
      </div>
    </section>
  )
}
