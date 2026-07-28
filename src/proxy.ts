import { clerkMiddleware } from '@clerk/nextjs/server'

// Next.js 16 renombro "middleware" a "proxy" (mismo archivo, mismo proposito).
// clerkMiddleware() aqui solo habilita el contexto de auth en cada request;
// NO protege rutas por si mismo. createRouteMatcher()/auth.protect() en este
// archivo estan deprecados por Clerk a favor de checks "resource-based":
// cada layout/page protegido (app/dashboard, app/curso, app/admin) verifica
// auth() por su cuenta, lo mas cerca posible del dato que protege.
// Ver https://clerk.com/docs/reference/nextjs/clerk-middleware
export default clerkMiddleware()

export const config = {
  matcher: [
    // Salta los internos de Next y archivos estaticos, salvo que vengan con query params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Siempre corre para rutas API
    '/(api|trpc)(.*)',
    // Siempre corre para las rutas internas del frontend de Clerk
    '/__clerk/(.*)',
  ],
}
