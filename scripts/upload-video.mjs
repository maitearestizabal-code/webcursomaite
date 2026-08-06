#!/usr/bin/env node
// Sube un archivo de video local a Bunny Stream y devuelve el UUID del video
// (el "bunny_video_id" que necesita scripts/create-course.mjs). Reemplaza el
// flujo manual de entrar al dashboard de Bunny y usar el botón "Upload".
//
// Uso:
//   node scripts/upload-video.mjs "C:\ruta\al\video.mp4" "Título de la lección"
//
// Lee BUNNY_STREAM_API_KEY y BUNNY_STREAM_LIBRARY_ID desde .env.tools.local
// y .env.local respectivamente.

import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { loadEnvFile } from "./lib/load-env.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

async function main() {
  const [videoPath, title] = process.argv.slice(2);
  if (!videoPath || !title) {
    fail('Uso: node scripts/upload-video.mjs "ruta/al/video.mp4" "Título de la lección"');
  }

  const resolvedPath = path.resolve(videoPath);
  let fileStat;
  try {
    fileStat = statSync(resolvedPath);
  } catch {
    fail(`No encuentro el archivo: ${resolvedPath}`);
  }

  const toolsEnv = loadEnvFile(path.join(projectRoot, ".env.tools.local"));
  const appEnv = loadEnvFile(path.join(projectRoot, ".env.local"));
  const apiKey = toolsEnv.BUNNY_STREAM_API_KEY;
  const libraryId = appEnv.BUNNY_STREAM_LIBRARY_ID;

  if (!apiKey) fail("Falta BUNNY_STREAM_API_KEY en .env.tools.local");
  if (!libraryId) fail("Falta BUNNY_STREAM_LIBRARY_ID en .env.local");

  const sizeMb = (fileStat.size / (1024 * 1024)).toFixed(1);
  console.log(`→ Creando entrada de video "${title}" (${sizeMb} MB) en la librería ${libraryId}...`);

  const createRes = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos`, {
    method: "POST",
    headers: { AccessKey: apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  const created = await createRes.json();
  if (!createRes.ok) {
    fail(`Bunny respondió ${createRes.status} al crear el video: ${JSON.stringify(created)}`);
  }
  const videoId = created.guid;
  console.log(`✓ Video creado: ${videoId}`);

  console.log(`→ Subiendo el archivo (puede tardar varios minutos según el peso)...`);
  const fileBuffer = readFileSync(resolvedPath);
  const uploadRes = await fetch(
    `https://video.bunnycdn.com/library/${libraryId}/videos/${videoId}`,
    {
      method: "PUT",
      headers: { AccessKey: apiKey, "Content-Type": "application/octet-stream" },
      body: fileBuffer,
    }
  );
  const uploadResult = await uploadRes.json();
  if (!uploadRes.ok || uploadResult.success === false) {
    fail(`Bunny respondió ${uploadRes.status} al subir el archivo: ${JSON.stringify(uploadResult)}`);
  }

  console.log(`\n✓ Video subido. Bunny lo está procesando (puede tardar unos minutos más en quedar "Finished").`);
  console.log(`  bunny_video_id: ${videoId}`);
  console.log(`\n  Pégalo en el JSON del curso (scripts/*.json) como "bunnyVideoId" de la lección correspondiente.`);
}

main().catch((err) => fail(err.message));
