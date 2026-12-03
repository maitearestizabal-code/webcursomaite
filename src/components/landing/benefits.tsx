const BENEFITS = [
  {
    title: 'Movilidad para espalda y caderas',
    description: 'Sesiones que incorporan la zona lumbar, la pelvis y las caderas con movimientos adaptados al embarazo.',
  },
  {
    title: 'Respiración en cada etapa',
    description: 'Ejercicios de respiración que puedes practicar mientras avanzas por los trimestres.',
  },
  {
    title: 'Trabajo del abdomen profundo',
    description: 'Movimientos de core adaptados a cada trimestre, con atención a la técnica y al ritmo.',
  },
  {
    title: 'Suelo pélvico con progresión',
    description: 'Ejercicios específicos de suelo pélvico integrados con fuerza y respiración.',
  },
  {
    title: 'Rutinas que caben en tu día',
    description: 'Sesiones de 15 a 25 minutos para entrenar en casa, sin ir al gimnasio.',
  },
  {
    title: 'Preparación para el parto',
    description: 'Movilidad de cadera, posiciones de parto y respiración en el módulo del tercer trimestre.',
  },
  {
    title: 'Constancia a tu ritmo',
    description: 'Un recorrido organizado por trimestres para retomar las sesiones cuando te resulte posible.',
  },
]

export function Benefits() {
  return (
    <section id="benefits">
      <div className="container">
        <div className="header fade-up">
          <div className="tag" style={{ marginBottom: '12px' }}>Beneficios</div>
          <h2 className="section-title">Lo que trabajamos durante el embarazo</h2>
          <p className="section-sub" style={{ margin: '0 auto' }}>
            Movilidad, fuerza y respiración en rutinas que cambian con cada trimestre.
          </p>
        </div>

        <div className="benefits-grid">
          {BENEFITS.map((benefit) => (
            <div className="benefit-card fade-up" key={benefit.title}>
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
