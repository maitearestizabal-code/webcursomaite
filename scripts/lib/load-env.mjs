// Lee un archivo .env simple (KEY=VALUE por línea) sin dependencias externas.
// Usado por los scripts de scripts/ para no requerir dotenv como dependencia
// de producción del proyecto.

import { readFileSync } from "node:fs";

export function loadEnvFile(absolutePath) {
  const raw = readFileSync(absolutePath, "utf8");
  const env = {};
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    env[trimmed.slice(0, idx)] = trimmed.slice(idx + 1);
  }
  return env;
}
