import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// Sin esto, jsdom acumula el DOM de cada render() entre tests del mismo
// archivo (no hay `globals: true` en vitest.config.mts, asi que el
// auto-cleanup de @testing-library/react no tiene un afterEach global al
// que enganchar).
afterEach(() => {
  cleanup()
})
