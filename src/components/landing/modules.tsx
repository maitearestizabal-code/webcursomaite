interface ModuleData {
  num: string
  title: string
  description: string
  tags: Array<{ label: string; pink?: boolean }>
  delay: string
}

const MODULES: ModuleData[] = [
  {
    num: '01',
    title: 'Bienvenida y evaluación inicial',
    description:
      'Conoce el programa, aprende los principios del entrenamiento seguro en el embarazo y realiza tu evaluación de punto de partida.',
    tags: [
      { label: 'Orientación', pink: true },
      { label: 'Evaluación' },
      { label: 'Seguridad', pink: true },
    ],
    delay: '0s',
  },
  {
    num: '02',
    title: 'Rutinas del primer trimestre',
    description:
      'Movimientos suaves, seguros y efectivos para las primeras semanas. Foco en movilidad, respiración y activación del suelo pélvico.',
    tags: [
      { label: 'Movilidad', pink: true },
      { label: 'Respiración' },
      { label: 'Suelo pélvico', pink: true },
    ],
    delay: '.08s',
  },
  {
    num: '03',
    title: 'Rutinas del segundo trimestre',
    description:
      'La etapa de más energía. Trabajamos fuerza funcional, estabilidad de core profundo y corrección postural para proteger tu espalda.',
    tags: [
      { label: 'Fuerza funcional', pink: true },
      { label: 'Core' },
      { label: 'Postura', pink: true },
    ],
    delay: '.16s',
  },
  {
    num: '04',
    title: 'Tercer trimestre y preparto',
    description:
      'Preparación activa para el parto. Movilidad de cadera, posiciones óptimas para el trabajo de parto y técnicas de respiración avanzadas.',
    tags: [
      { label: 'Cadera', pink: true },
      { label: 'Posiciones de parto' },
      { label: 'Preparto', pink: true },
    ],
    delay: '.24s',
  },
]

export function Modules() {
  return (
    <section id="modules">
      <div className="container">
        <div className="header fade-up">
          <div className="tag" style={{ marginBottom: '12px' }}>
            El programa
          </div>
          <h2 className="section-title">4 módulos diseñados para acompañarte</h2>
          <p className="section-sub" style={{ margin: '0 auto' }}>
            Cada módulo evoluciona con tu embarazo. No es fitness genérico adaptado — es un
            programa creado desde cero para embarazadas.
          </p>
        </div>

        <div className="modules-grid">
          {MODULES.map((mod) => (
            <div className="module-card fade-up" style={{ transitionDelay: mod.delay }} key={mod.num}>
              <div className="module-num">{mod.num}</div>
              <h3>{mod.title}</h3>
              <p>{mod.description}</p>
              <div className="module-tags">
                {mod.tags.map((tag) => (
                  <span className={`module-tag ${tag.pink ? 'pink' : ''}`} key={tag.label}>
                    {tag.label}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
