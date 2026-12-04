import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export',
  // Next detecta un package-lock.json en el home del usuario (fuera de este
  // proyecto) y de otro modo infiere ahi la raiz del workspace por error.
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
