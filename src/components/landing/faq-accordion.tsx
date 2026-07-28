'use client'

import { useState } from 'react'

export interface FaqItemData {
  question: string
  answer: string
}

interface FaqAccordionProps {
  items: FaqItemData[]
}

export function FaqAccordion({ items }: FaqAccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <div className="faq-list">
      {items.map((item, index) => (
        <details
          key={item.question}
          className="faq-item fade-up"
          style={{ transitionDelay: `${index * 0.06}s` }}
          open={openIndex === index}
        >
          {/*
            onClick + preventDefault (no onToggle): dejar que el navegador
            togglee el <details> nativamente antes de que React reconcilie
            el prop `open` hace que, al abrir uno nuevo, el toggle nativo del
            que se cierra dispare su propio evento "toggle" y pise el estado
            — el segundo item nunca queda abierto. Controlando el open 100%
            desde React se evita esa carrera.
          */}
          <summary
            className="faq-q"
            onClick={(event) => {
              event.preventDefault()
              setOpenIndex((current) => (current === index ? null : index))
            }}
          >
            {item.question}
            <span className="faq-arrow">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--fg)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </span>
          </summary>
          <p className="faq-a">{item.answer}</p>
        </details>
      ))}
    </div>
  )
}
