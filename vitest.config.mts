import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    alias: {
      // El paquete real lanza un error fuera del bundler de Next (que resuelve
      // la condicion "react-server" a su empty.js, no exportado como subpath
      // publico). Bajo Vitest lo reemplazamos por un shim propio no-op para
      // poder testear codigo que lo importa por seguridad.
      'server-only': fileURLToPath(new URL('./test/server-only-shim.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
  },
})
