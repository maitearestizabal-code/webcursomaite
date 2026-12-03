'use client'

import { useRef, type PointerEvent } from 'react'
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { CheckIcon } from './check-icon'

export function Hero() {
  const section = useRef<HTMLElement>(null)
  const reducedMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] })
  const camera = useSpring(scrollYProgress, { stiffness: 110, damping: 30, mass: 0.4 })
  const photoY = useTransform(camera, [0, 1], [0, -48])
  const photoScale = useTransform(camera, [0, 1], [1, 1.13])
  const copyY = useTransform(camera, [0, 1], [0, -56])
  const outlineY = useTransform(camera, [0, 1], [0, 36])
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const depthX = useTransform(useSpring(pointerX, { stiffness: 90, damping: 20 }), [-1, 1], [-10, 10])
  const depthY = useTransform(useSpring(pointerY, { stiffness: 90, damping: 20 }), [-1, 1], [-6, 6])
  const spotX = useMotionValue(0)
  const spotY = useMotionValue(0)
  const smoothSpotX = useSpring(spotX, { stiffness: 180, damping: 24 })
  const smoothSpotY = useSpring(spotY, { stiffness: 180, damping: 24 })

  const pointerPosition = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, width: rect.width, height: rect.height }
  }
  const enterPhoto = (event: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || event.pointerType !== 'mouse') return
    const { x, y } = pointerPosition(event)
    smoothSpotX.jump(x)
    smoothSpotY.jump(y)
    spotX.set(x)
    spotY.set(y)
  }
  const movePhoto = (event: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || event.pointerType !== 'mouse') return
    const { x, y, width, height } = pointerPosition(event)
    pointerX.set((x / width) * 2 - 1)
    pointerY.set((y / height) * 2 - 1)
    spotX.set(x)
    spotY.set(y)
  }

  return <section id="hero" className="cinematic-course" ref={section}>
    <div className="container hero-grid">
      <motion.div className="hero-copy" style={reducedMotion ? undefined : { y: copyY }}>
        <div className="hero-intro">
          <div className="hero-badge">Programa prenatal · Por trimestres</div>
          <h1 className="hero-h1">Llega al parto <em>fuerte, ágil y sin miedo:</em> entrenando 20 minutos al día desde tu casa</h1>
          <p className="hero-sub">Programa de entrenamiento prenatal adaptado a cada trimestre, diseñado especialmente para embarazadas que quieren vivir su maternidad en movimiento.</p>
          <div className="hero-ctas">
            <a href="#pricing" className="btn-primary">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
              Quiero empezar hoy · $18.87 USD
            </a>
          </div>
          <div className="hero-trust">
            <div className="hero-trust-item"><CheckIcon size={18} /> Sin gimnasio</div>
            <div className="hero-trust-item"><CheckIcon size={18} /> 15–25 min por sesión</div>
            <div className="hero-trust-item"><CheckIcon size={18} /> Garantía 7 días</div>
          </div>
        </div>
      </motion.div>
      <div className="hero-visual" onPointerEnter={enterPhoto} onPointerMove={movePhoto} onPointerLeave={() => { pointerX.set(0); pointerY.set(0) }}>
        <motion.span className="hero-outline" aria-hidden="true" style={reducedMotion ? undefined : { y: outlineY }}>MAITE</motion.span>
        <div className="hero-image-frame">
          <motion.div className="hero-photo" style={reducedMotion ? undefined : { y: photoY, scale: photoScale }}>
            <motion.div className="hero-depth" style={reducedMotion ? undefined : { x: depthX, y: depthY }}>
              <picture><source srcSet="/uploads/HERO.webp" type="image/webp" /><img src="/uploads/HERO-opt.jpg" alt="Maite sentada sobre una colchoneta durante su embarazo, junto a una pesa" width={800} height={1066} fetchPriority="high" /></picture>
            </motion.div>
          </motion.div>
          <motion.div className="hero-spotlight" aria-hidden="true" style={reducedMotion ? undefined : { x: smoothSpotX, y: smoothSpotY }} />
          <span className="hero-photo-index" aria-hidden="true">Maite / 01</span>
        </div>
        <div className="hero-glass"><span>Maternidad en Movimiento</span><strong>Fuerza que crece<br />contigo</strong></div>
      </div>
    </div>
    <div className="container hero-bottom"><span>Entrenamiento prenatal · Desde casa</span><span>Desliza para descubrir ↓</span></div>
  </section>
}
