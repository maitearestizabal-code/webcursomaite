#!/usr/bin/env node
// Automatiza lo que antes había que hacer a mano en el dashboard de Vercel:
// 1) Sube cada variable de .env.local a Production, Preview y Development.
// 2) Dispara un deploy a producción.
//
// Reemplaza cualquier valor que ya exista (por si se corre más de una vez).
//
// Uso:
//   node scripts/deploy-vercel.mjs           # sube variables + deploy
//   node scripts/deploy-vercel.mjs --env-only  # solo sube variables, no deploya

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { loadEnvFile } from "./lib/load-env.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const ENVIRONMENTS = ["production", "preview", "development"];

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function vercel(args, { token, scope }) {
  return execFileSync(
    "vercel",
    [...args, "--token", token, "--scope", scope, "--yes"],
    { cwd: projectRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  );
}

async function main() {
  const toolsEnv = loadEnvFile(path.join(projectRoot, ".env.tools.local"));
  const appEnv = loadEnvFile(path.join(projectRoot, ".env.local"));
  const token = toolsEnv.VERCEL_TOKEN;
  const scope = toolsEnv.VERCEL_SCOPE || "maitenmov";

  if (!token) fail("Falta VERCEL_TOKEN en .env.tools.local");

  const envOnly = process.argv.includes("--env-only");
  const varNames = Object.keys(appEnv);

  console.log(`→ Subiendo ${varNames.length} variables a Production, Preview y Development...`);
  for (const name of varNames) {
    const value = appEnv[name];
    for (const environment of ENVIRONMENTS) {
      try {
        // Si ya existe, la borra primero (si no, "add" falla con "ya existe").
        try {
          vercel(["env", "rm", name, environment], { token, scope });
        } catch {
          // No existía todavía — está bien, seguimos.
        }
        vercel(["env", "add", name, environment, "--value", value], { token, scope });
        console.log(`  ✓ ${name} → ${environment}`);
      } catch (err) {
        fail(`No pude subir ${name} a ${environment}: ${err.message}`);
      }
    }
  }

  if (envOnly) {
    console.log("\n✓ Variables subidas. No se hizo deploy (--env-only).");
    return;
  }

  console.log("\n→ Desplegando a producción...");
  const output = vercel(["deploy", "--prod"], { token, scope });
  console.log(output);
  console.log("\n✓ Deploy disparado.");
}

main().catch((err) => fail(err.message));
