const STATS = [
  { value: '4', label: 'Módulos completos' },
  { value: '20 min', label: 'Por sesión' },
  { value: '3 trimestres', label: 'Adaptado a tu etapa' },
  { value: '7 días', label: 'Garantía total' },
  { value: '$0', label: 'Equipamiento necesario' },
]

export function ProofStrip() {
  return (
    <div id="proof">
      <div className="container">
        {STATS.map((stat, index) => (
          <div key={stat.label} style={{ display: 'contents' }}>
            {index > 0 && <div className="proof-divider" />}
            <div className="proof-stat">
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
