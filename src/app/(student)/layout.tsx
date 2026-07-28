import { SiteHeader } from '@/components/site-header'

/**
 * Layout compartido por /dashboard y /curso/* (spec, seccion 4.1). Reutiliza
 * el mismo header del landing; cada page de este grupo hace su propio check
 * de auth con requireIdentity() (proteccion "resource-based", ver
 * src/proxy.ts) antes de renderizar nada.
 */
export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <div className="student-shell">
        <div className="container">{children}</div>
      </div>
    </>
  )
}
