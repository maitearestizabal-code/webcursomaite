'use client'

import { useEffect } from 'react'

/**
 * Reproduce el efecto "fade-up al hacer scroll" y el ocultamiento del CTA
 * flotante mobile cuando la seccion de precio es visible (igual que el
 * <script> del sitio estatico original). Sin salida visual propia: solo
 * sincroniza con IntersectionObserver, el caso de uso previsto para
 * useEffect.
 */
export function ScrollReveal() {
  useEffect(() => {
    const fadeEls = document.querySelectorAll('.fade-up')
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('visible')
        })
      },
      { threshold: 0.12 }
    )
    fadeEls.forEach((el) => revealObserver.observe(el))

    const pricingSection = document.getElementById('pricing')
    const floatingCta = document.querySelector<HTMLElement>('.floating-cta')
    let pricingObserver: IntersectionObserver | undefined

    if (pricingSection && floatingCta) {
      pricingObserver = new IntersectionObserver(
        ([entry]) => {
          floatingCta.style.display = entry.isIntersecting ? 'none' : ''
        },
        { threshold: 0.1 }
      )
      pricingObserver.observe(pricingSection)
    }

    return () => {
      revealObserver.disconnect()
      pricingObserver?.disconnect()
    }
  }, [])

  return null
}
