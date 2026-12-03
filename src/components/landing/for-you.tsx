const YES_ITEMS = [
  'Estás embarazada (en cualquier trimestre) y quieres mantenerte activa de forma segura',
  'Quieres llegar al parto fuerte, con herramientas reales y sin miedo',
  'No tienes tiempo para ir al gimnasio y necesitas rutinas cortas desde casa',
  'Quieres trabajar movilidad, abdomen profundo y suelo pélvico con una rutina adaptada',
  'Buscas una guía profesional confiable en lugar de información contradictoria',
]

const NO_ITEMS = [
  'Tu objetivo es perder peso durante el embarazo',
  'Tienes una contraindicación médica para hacer ejercicio (consulta siempre a tu médico)',
  'Buscas una rutina que no requiera práctica regular',
  'Buscas entrenamiento de alta intensidad o competitivo',
]

export function ForYou() {
  return (
    <section id="foryou">
      <div className="container">
        <div className="header fade-up">
          <div className="tag" style={{ marginBottom: '12px' }}>
            ¿Es para ti?
          </div>
          <h2 className="section-title">¿Te sirve este formato de entrenamiento?</h2>
        </div>

        <div className="foryou-grid">
          <div className="foryou-card yes fade-up">
            <div className="foryou-card-title">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#059669"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              Este programa es para ti si…
            </div>
            <ul className="foryou-list">
              {YES_ITEMS.map((item) => (
                <li key={item}>
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#059669"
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
          </div>

          <div className="foryou-card no fade-up" style={{ transitionDelay: '.1s' }}>
            <div className="foryou-card-title">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#E11D48"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
              Este programa no es para ti si…
            </div>
            <ul className="foryou-list">
              {NO_ITEMS.map((item) => (
                <li key={item}>
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#E11D48"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
