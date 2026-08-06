'use client'

import { useState } from 'react'
import { ActionForm } from '@/components/action-form'
import { createPlanAction, setPlanActiveAction } from '@/lib/admin/plans-actions'
import type { Course, Plan } from '@/lib/supabase/types'

const BILLING_LABELS: Record<Plan['billing_interval'], string> = {
  one_time: 'Pago único',
  monthly: 'Mensual',
  yearly: 'Anual',
  custom: 'Personalizado',
}

function formatPrice(plan: Plan): string {
  const amount = new Intl.NumberFormat('es-CL').format(plan.price_amount)
  return `${plan.currency} ${amount}`
}

interface PlansManagerProps {
  plans: Plan[]
  courses: Course[]
}

/** /admin/planes: tabla de planes existentes + form para crear uno nuevo (spec de diseño, seccion 4). */
export function PlansManager({ plans, courses }: PlansManagerProps) {
  const [isCreating, setIsCreating] = useState(plans.length === 0)
  const [billingInterval, setBillingInterval] = useState<Plan['billing_interval']>('monthly')

  return (
    <div>
      {plans.length > 0 && (
        <div className="admin-table-wrap" style={{ marginBottom: '32px' }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Curso</th>
                <th>Precio</th>
                <th>Cobro</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => {
                const course = courses.find((c) => c.id === plan.course_id)
                return (
                  <tr key={plan.id}>
                    <td>{plan.name}</td>
                    <td>{course?.title ?? '—'}</td>
                    <td>{formatPrice(plan)}</td>
                    <td>
                      {BILLING_LABELS[plan.billing_interval]}
                      {plan.billing_interval === 'custom' && plan.interval_months
                        ? ` (cada ${plan.interval_months} meses)`
                        : ''}
                    </td>
                    <td>
                      <span className={`enrollment-status ${plan.is_active ? 'active' : 'revoked'}`}>
                        {plan.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <ActionForm action={setPlanActiveAction}>
                        <input type="hidden" name="planId" value={plan.id} />
                        <input type="hidden" name="isActive" value={plan.is_active ? 'false' : 'true'} />
                        <button type="submit" className="nav-account-link">
                          {plan.is_active ? 'Desactivar' : 'Activar'}
                        </button>
                      </ActionForm>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {isCreating ? (
        <ActionForm action={createPlanAction} className="admin-form">
          <h2>Nuevo plan</h2>
          <div className="admin-form-row">
            <label htmlFor="plan-courseId">Curso que desbloquea</label>
            <select id="plan-courseId" name="courseId" required defaultValue={courses[0]?.id}>
              {courses.map((course) => (
                <option value={course.id} key={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-form-row">
            <label htmlFor="plan-name">Nombre</label>
            <input id="plan-name" name="name" placeholder="Plan mensual" required />
          </div>
          <div className="admin-form-row">
            <label htmlFor="plan-slug">Slug</label>
            <input id="plan-slug" name="slug" placeholder="plan-mensual" required />
          </div>
          <div className="admin-form-row">
            <label htmlFor="plan-description">Descripción (opcional)</label>
            <input id="plan-description" name="description" />
          </div>
          <div className="admin-form-row">
            <label htmlFor="plan-priceAmount">Precio</label>
            <input id="plan-priceAmount" name="priceAmount" type="number" min="0" required />
          </div>
          <div className="admin-form-row">
            <label htmlFor="plan-currency">Moneda (ISO)</label>
            <input id="plan-currency" name="currency" defaultValue="CLP" maxLength={3} required />
          </div>
          <div className="admin-form-row">
            <label htmlFor="plan-billingInterval">Tipo de cobro</label>
            <select
              id="plan-billingInterval"
              name="billingInterval"
              value={billingInterval}
              onChange={(e) => setBillingInterval(e.target.value as Plan['billing_interval'])}
            >
              <option value="one_time">Pago único</option>
              <option value="monthly">Mensual</option>
              <option value="yearly">Anual</option>
              <option value="custom">Personalizado (cada N meses)</option>
            </select>
          </div>
          {billingInterval === 'custom' && (
            <div className="admin-form-row">
              <label htmlFor="plan-intervalMonths">Cobrar cada cuántos meses</label>
              <input id="plan-intervalMonths" name="intervalMonths" type="number" min="1" required />
            </div>
          )}
          <button type="submit" className="btn-primary">
            Crear plan
          </button>
        </ActionForm>
      ) : (
        <button type="button" className="content-add-btn" onClick={() => setIsCreating(true)}>
          + Crear plan nuevo
        </button>
      )}
    </div>
  )
}
