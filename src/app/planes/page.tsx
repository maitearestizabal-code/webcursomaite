import type { Metadata } from 'next'
import { SiteHeader } from '@/components/site-header'
import { createPlansRepo } from '@/lib/repositories/plans-repo'
import { createCourseRepo } from '@/lib/repositories/course-repo'
import { isMercadoPagoConfigured } from '@/lib/mercadopago'
import { PlanCta } from '@/components/student/plan-cta'

export const metadata: Metadata = {
  title: 'Planes · Maternidad en Movimiento',
  robots: { index: false }, // pagina de checkout, no de descubrimiento SEO
}

// Sin esto, Next intenta pre-renderizar esta pagina en build time (no llama
// a ninguna API "dinamica" de Next como cookies()/auth() que la excluya
// automaticamente) — y un plan creado despues del build no aparecería hasta
// el proximo deploy. Los planes cambian desde /admin/planes sin redeploy.
export const dynamic = 'force-dynamic'

const BILLING_LABELS: Record<string, string> = {
  one_time: 'pago único',
  monthly: 'al mes',
  yearly: 'al año',
  custom: 'recurrente',
}

function formatPrice(amount: number, currency: string): string {
  return `${currency} ${new Intl.NumberFormat('es-CL').format(amount)}`
}

/**
 * Pagina publica de planes (spec de diseño, seccion 4.3). Convive con el
 * checkout de Hotmart del landing — no lo reemplaza. Visible sin sesion;
 * PlanCta exige login solo al momento de suscribirse (ver checkout-actions.ts).
 */
export default async function PlanesPage() {
  const [plans, courses] = await Promise.all([
    createPlansRepo().listActive(),
    createCourseRepo().listCourses(),
  ])
  const mpConfigured = isMercadoPagoConfigured()

  return (
    <>
      <SiteHeader />
      <div className="student-shell">
        <div className="container">
          <div className="empty-state" style={{ margin: '0 auto 48px' }}>
            <h1 className="section-title">Planes</h1>
            <p className="section-sub" style={{ margin: '0 auto' }}>
              Elige la modalidad que más te acomode. El acceso se activa apenas se confirma el pago.
            </p>
          </div>

          {plans.length === 0 ? (
            <p style={{ textAlign: 'center' }}>Todavía no hay planes publicados.</p>
          ) : (
            <div className="plan-grid">
              {plans.map((plan) => {
                const course = courses.find((c) => c.id === plan.course_id)
                return (
                  <div className="plan-card" key={plan.id}>
                    <span className="tag">{course?.title ?? 'Curso'}</span>
                    <h3 className="plan-card-name">{plan.name}</h3>
                    {plan.description && <p className="plan-card-desc">{plan.description}</p>}
                    <div className="plan-card-price">
                      <span className="plan-card-amount">{formatPrice(plan.price_amount, plan.currency)}</span>
                      <span className="plan-card-suffix">
                        {plan.billing_interval === 'custom' && plan.interval_months
                          ? `cada ${plan.interval_months} meses`
                          : BILLING_LABELS[plan.billing_interval]}
                      </span>
                    </div>
                    <PlanCta planId={plan.id} isMercadoPagoConfigured={mpConfigured} />
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
