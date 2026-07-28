import { HotmartCtaLink } from './hotmart-cta-link'
import { HOTMART_CHECKOUT_URL } from './hotmart'

const INCLUDES = [
  'Acceso inmediato a los 4 módulos completos',
  'Rutinas adaptadas a cada trimestre (15–25 min)',
  'Sin equipamiento requerido — desde casa',
  'Acceso mensual + actualizaciones incluidas',
  'Acceso por email inmediato tras el pago (Hotmart)',
]

export function Pricing() {
  return (
    <section id="pricing">
      <div className="container">
        <div className="header fade-up">
          <div
            className="tag"
            style={{ marginBottom: '12px', background: 'rgba(255,255,255,.15)', color: 'var(--border)' }}
          >
            Precio de lanzamiento
          </div>
          <h2 className="section-title">Empieza hoy con acceso completo</h2>
          <p className="section-sub">Acceso mensual a todos los módulos y futuras actualizaciones.</p>
        </div>

        <div className="pricing-layout">
          <div className="pricing-img-col fade-up">
            <picture>
              <source srcSet="/uploads/IMG_1443.webp" type="image/webp" />
              <img
                src="/uploads/IMG_1443-opt.jpg"
                alt="Maternidad activa — embarazada en movimiento"
                width={1100}
                height={1466}
                loading="lazy"
                decoding="async"
              />
            </picture>
          </div>

          <div className="pricing-card fade-up">
            <div className="pricing-top">
              <div className="launch">🚀 Oferta de lanzamiento</div>
              <div className="pricing-name">Maternidad en Movimiento</div>
              <div className="pricing-price-row">
                <div className="price-old">$49 USD</div>
                <div>
                  <span className="price-currency">$</span>
                  <span className="price-new">18.87</span>
                  <span className="price-suffix"> USD</span>
                </div>
              </div>
              <div className="price-disc">Ahorras 62%</div>
            </div>
            <div className="pricing-body">
              <ul className="pricing-includes">
                {INCLUDES.map((item) => (
                  <li key={item}>
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#8B5CF6"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    {item}
                  </li>
                ))}
              </ul>
              <div className="pricing-cta-wrap">
                <HotmartCtaLink href={HOTMART_CHECKOUT_URL} className="btn-primary">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                    <line x1="1" y1="10" x2="23" y2="10" />
                  </svg>
                  Quiero empezar hoy · $18.87 USD
                </HotmartCtaLink>
              </div>
              <div className="pricing-guarantee">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                Garantía de 7 días · Reembolso 100% sin preguntas
              </div>
              <div className="pricing-secure">
                <div className="secure-item">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Pago 100% seguro
                </div>
                <div className="secure-item">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                  </svg>
                  Hotmart
                </div>
                <div className="secure-item">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  Acceso inmediato
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
