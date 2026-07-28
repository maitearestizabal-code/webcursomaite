export function Footer() {
  return (
    <footer>
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="footer-logo">
              Maternidad <span>en Movimiento</span>
            </div>
            <p>
              Programa de entrenamiento prenatal diseñado para acompañarte trimestre a trimestre
              hacia un parto activo, informado y sin miedo.
            </p>
          </div>
          <div className="footer-col">
            <h4>Programa</h4>
            <ul>
              <li>
                <a href="#benefits">Beneficios</a>
              </li>
              <li>
                <a href="#modules">Módulos</a>
              </li>
              <li>
                <a href="#maite">Sobre Maite</a>
              </li>
              <li>
                <a href="#pricing">Precio</a>
              </li>
              <li>
                <a href="#faq">FAQ</a>
              </li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Contacto</h4>
            <ul>
              <li>
                <a href="mailto:maitenmovimiento@gmail.com">maitenmovimiento@gmail.com</a>
              </li>
            </ul>
            <div className="footer-account-cta">
              <a href="#pricing" className="btn-primary" style={{ fontSize: '.85rem', padding: '13px 22px' }}>
                Acceder ahora
              </a>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Maite Arestizabal · Maternidad en Movimiento</span>
          <span>Plataforma de pago: Hotmart</span>
        </div>
      </div>
    </footer>
  )
}
