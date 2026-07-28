import { CheckIcon } from './check-icon'
import { HotmartCtaLink } from './hotmart-cta-link'
import { HOTMART_CHECKOUT_URL } from './hotmart'

const ITEMS = [
  {
    num: 1,
    title: 'Bienvenida y evaluación inicial',
    description: 'Conoce el programa y tu punto de partida antes de comenzar.',
  },
  {
    num: 2,
    title: 'Rutinas del primer trimestre',
    description: 'Movilidad, respiración y activación del suelo pélvico.',
  },
  {
    num: 3,
    title: 'Rutinas del segundo trimestre',
    description: 'Fuerza funcional, core profundo y corrección postural.',
  },
  {
    num: 4,
    title: 'Tercer trimestre y preparto',
    description: 'Movilidad de cadera, posiciones de parto y respiraciones.',
  },
]

export function Incluye() {
  return (
    <section id="incluye" style={{ background: '#fff', padding: '64px 0' }}>
      <div className="container">
        <div className="fade-up" style={{ textAlign: 'center', marginBottom: '40px' }}>
          <div className="tag" style={{ marginBottom: '12px' }}>
            El programa
          </div>
          <h2 className="section-title">Lo que incluye el programa</h2>
        </div>

        <div className="fade-up incluye-grid">
          {ITEMS.map((item) => (
            <div className="incluye-item" key={item.num}>
              <div className="hero-module-num">{item.num}</div>
              <div>
                <strong>{item.title}</strong>
                <p>{item.description}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="fade-up" style={{ textAlign: 'center', marginTop: '36px' }}>
          <HotmartCtaLink href={HOTMART_CHECKOUT_URL} className="btn-primary">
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
          </HotmartCtaLink>
          <div className="incluye-cta-note">
            <CheckIcon size={16} />
            Garantía 7 días · Acceso inmediato · Precio: $18.87 USD
          </div>
        </div>
      </div>
    </section>
  )
}
