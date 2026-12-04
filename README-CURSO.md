# Maternidad en Movimiento · web del curso

Landing del programa prenatal construida con Next.js 16, React 19 y Manrope. La compra y entrega del programa se realizan en Hotmart; esta web no administra alumnas, pagos ni videos.

## Desarrollo

Requiere Node.js 22.

```bash
npm ci
npm run dev
```

No se necesitan variables de Clerk, Supabase, Bunny ni MercadoPago. La URL de checkout está en `src/components/landing/hotmart.ts`; el evento `InitiateCheckout` del píxel de Meta se dispara desde `hotmart-cta-link.tsx`.

## Verificación

```bash
npm run lint
npm run test
npm run build
```

El build funciona sin claves de servicios externos. La portada, beneficios, módulos, precio, FAQ y sus animaciones se encuentran en `src/components/landing/`.

## Publicación

Netlify ejecuta `npm run build` y publica `out/`, el export generado por Next.js. Así se mantiene el dominio `curso.maitenmovimiento.cl` sin depender de servicios de backend. El antiguo `index.html` permanece como respaldo temporal y no forma parte de `out/`.

Tras publicar, comprobar la portada, los recursos de `/uploads/`, el enlace a Hotmart y el píxel de Meta antes de retirar los archivos estáticos anteriores.
