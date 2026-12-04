import Link from 'next/link'
export function SiteHeader() {
  return (
    <nav>
      <div className="container">
        <Link href="/" className="nav-logo">
          Maternidad <span>en Movimiento</span>
        </Link>
        <div className="nav-actions">
          <a href="#pricing" className="btn-primary nav-cta">
            Ver oferta
          </a>
        </div>
      </div>
    </nav>
  )
}
