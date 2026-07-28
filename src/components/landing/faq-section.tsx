import { FaqAccordion, type FaqItemData } from './faq-accordion'

const FAQ_ITEMS: FaqItemData[] = [
  {
    question: '¿Es seguro hacer ejercicio durante el embarazo?',
    answer:
      'Sí, siempre que sea un ejercicio diseñado específicamente para el embarazo y adaptado a tu trimestre. Este programa está creado por una especialista prenatal para ser 100% seguro. Igualmente, si tienes dudas médicas, consulta a tu ginecólogo antes de comenzar.',
  },
  {
    question: '¿Necesito equipamiento o ir al gimnasio?',
    answer:
      'No necesitas ningún equipamiento especial ni membresía de gimnasio. Todas las rutinas están diseñadas para hacerlas en casa, con una esterilla como único elemento opcional.',
  },
  {
    question: '¿Cuánto tiempo duran las sesiones?',
    answer:
      'Cada sesión dura entre 15 y 25 minutos. El programa está pensado para mamás con agendas reales: 3 a 4 veces por semana es suficiente para ver resultados.',
  },
  {
    question: '¿Puedo empezar en el tercer trimestre?',
    answer:
      'Sí. El programa está organizado por trimestres, por lo que puedes comenzar directamente desde el módulo correspondiente a tu etapa. Si estás en el tercer trimestre, el módulo 4 tiene todo lo que necesitas para prepararte para el parto.',
  },
  {
    question: '¿Cómo accedo al programa tras el pago?',
    answer:
      'Una vez realizado el pago, recibirás un correo electrónico de Hotmart con tu acceso. El acceso es inmediato — podrás ver los contenidos cuando quieras, las veces que quieras, durante tu suscripción mensual.',
  },
  {
    question: '¿Qué pasa si no me convence?',
    answer:
      'Tienes 7 días desde la fecha de compra para solicitar un reembolso completo, sin preguntas y sin letra chica. Simplemente escríbenos a maitenmovimiento@gmail.com y gestionamos la devolución de inmediato.',
  },
]

export function FaqSection() {
  return (
    <section id="faq">
      <div className="container">
        <div className="header fade-up">
          <div className="tag" style={{ marginBottom: '12px' }}>
            Preguntas frecuentes
          </div>
          <h2 className="section-title">Todo lo que necesitas saber</h2>
        </div>
        <FaqAccordion items={FAQ_ITEMS} />
      </div>
    </section>
  )
}
