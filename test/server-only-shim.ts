// Reemplaza a 'server-only' durante los tests (ver vitest.config.mts).
// El paquete real solo resuelve a un no-op bajo la condicion "react-server"
// del bundler de Next; fuera de ese bundler siempre lanza un error.
export {}
