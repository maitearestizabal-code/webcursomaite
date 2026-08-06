#!/usr/bin/env node
// Crea (o actualiza) un curso completo en Supabase — curso, módulos y lecciones —
// a partir de un único archivo JSON. Reemplaza el flujo manual de copiar/pegar
// inserts en el SQL Editor de Supabase.
//
// Uso:
//   node scripts/create-course.mjs scripts/mi-curso.json
//
// El JSON de entrada sigue el formato de scripts/course-content.example.json.
// Lee las credenciales de Supabase desde .env.local (mismo archivo que usa el
// proyecto para correr localmente), no hay que pasarlas por argumento.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { loadEnvFile } from "./lib/load-env.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function loadEnvLocal() {
  return loadEnvFile(path.join(projectRoot, ".env.local"));
}

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

async function supabaseRequest(env, { method, table, body, query = "" }) {
  const url = `${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}${query}`;
  const res = await fetch(url, {
    method,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    fail(`Supabase respondió ${res.status} en ${table}: ${text}`);
  }
  return data;
}

async function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    fail("Falta el archivo JSON. Uso: node scripts/create-course.mjs ruta/al/curso.json");
  }

  const env = loadEnvLocal();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    fail("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  }

  const course = JSON.parse(readFileSync(path.resolve(inputPath), "utf8"));
  if (!course.slug || !course.title || !Array.isArray(course.modules)) {
    fail("El JSON necesita al menos: slug, title y modules (array).");
  }

  // Valida TODO antes de crear nada — si algo falta a mitad del curso, no
  // queremos dejar módulos/lecciones a medio crear en la base real.
  for (const mod of course.modules) {
    for (const lesson of mod.lessons ?? []) {
      if (!lesson.bunnyVideoId || lesson.bunnyVideoId.startsWith("REEMPLAZA")) {
        fail(
          `El módulo "${mod.title}", lección "${lesson.title}" no tiene un bunnyVideoId real. ` +
            `Sube el video a Bunny primero y pega el UUID en el JSON. No se creó nada todavía.`
        );
      }
    }
  }

  console.log(`→ Creando curso "${course.title}" (${course.slug})...`);
  const [createdCourse] = await supabaseRequest(env, {
    method: "POST",
    table: "courses",
    body: {
      slug: course.slug,
      title: course.title,
      description: course.description ?? null,
    },
  });
  console.log(`✓ Curso creado: ${createdCourse.id}`);

  for (let m = 0; m < course.modules.length; m++) {
    const mod = course.modules[m];
    console.log(`  → Módulo ${m + 1}: "${mod.title}"...`);
    const [createdModule] = await supabaseRequest(env, {
      method: "POST",
      table: "modules",
      body: {
        course_id: createdCourse.id,
        title: mod.title,
        order_index: m + 1,
      },
    });
    console.log(`  ✓ Módulo creado: ${createdModule.id}`);

    const lessons = Array.isArray(mod.lessons) ? mod.lessons : [];
    for (let l = 0; l < lessons.length; l++) {
      const lesson = lessons[l];
      console.log(`    → Lección ${l + 1}: "${lesson.title}"...`);
      await supabaseRequest(env, {
        method: "POST",
        table: "lessons",
        body: {
          module_id: createdModule.id,
          title: lesson.title,
          bunny_video_id: lesson.bunnyVideoId,
          order_index: l + 1,
        },
      });
      console.log(`    ✓ Lección creada`);
    }
  }

  console.log(`\n✓ Listo. Curso "${course.title}" creado con todos sus módulos y lecciones.`);
}

main().catch((err) => fail(err.message));
