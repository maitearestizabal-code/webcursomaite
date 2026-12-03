'use client'

import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'

export function Hero() {
  const section = useRef<HTMLElement>(null)
  const reducedMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] })
  const camera = useSpring(scrollYProgress, { stiffness: 110, damping: 30, mass: 0.4 })
  const photoY = useTransform(camera, [0, 1], [0, -48])
  const photoScale = useTransform(camera, [0, 1], [1, 1.13])
  const copyY = useTransform(camera, [0, 1], [0, -56])
  return <section id="hero" className="cinematic-course" ref={section}>
    <div className="container hero-grid">
      <motion.div className="hero-copy" style={reducedMotion ? undefined : { y: copyY }}>
        <div className="hero-intro">
          <div className="hero-badge">Programa prenatal · Por trimestres</div>
          <h1 className="hero-h1">Fuerza que crece <em>contigo</em></h1>
          <p className="hero-sub">Entrena 20 minutos al día desde casa con un programa prenatal adaptado a cada trimestre y a tu propio ritmo.</p>
          <div className="hero-ctas">
            <a href="#pricing" className="btn-primary">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
              Quiero empezar hoy · $18.87 USD
            </a>
          </div>
        </div>
      </motion.div>
      <div className="hero-visual">
        <div className="hero-image-frame">
          <motion.div className="hero-photo" style={reducedMotion ? undefined : { y: photoY, scale: photoScale }}>
            <picture><source srcSet="/uploads/HERO.webp" type="image/webp" /><img src="/uploads/HERO-opt.jpg" alt="Maite sentada sobre una colchoneta durante su embarazo, junto a una pesa" width={800} height={1066} fetchPriority="high" /></picture>
          </motion.div>
        </div>
      </div>
    </div>
    <div className="container hero-bottom"><span>Entrenamiento prenatal · Desde casa</span><span>Desliza para descubrir ↓</span></div>
  </section>
}
