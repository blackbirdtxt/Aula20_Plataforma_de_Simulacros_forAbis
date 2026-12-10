<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Imágenes de preguntas (Supabase Storage)

- Bucket: `preguntas-img` (público, límite 2 MB por archivo, MIME permitidos: `image/png`, `image/jpeg`, `image/webp`).
- Infra SQL: `supabase/preguntas_imagenes_storage.sql` crea/actualiza el bucket, agrega `preguntas.imagen_url` (`TEXT`, nullable) y define políticas RLS en `storage.objects`:
  - `SELECT` público para `bucket_id = 'preguntas-img'`.
  - `INSERT/UPDATE/DELETE` solo `authenticated` para `bucket_id = 'preguntas-img'`.
- Modelo de datos: `src/types/database.ts` incluye `imagen_url` en `Pregunta`/`PreguntaInsert`; `src/lib/pdfParser.ts` inicializa `imagen_url: null` al parsear preguntas.
- Flujo de imagen en cliente: `src/lib/compressImageForUpload.ts` (`compressImageForUpload`) valida PNG/JPG/WebP, redimensiona (ancho máx. 1200px por defecto), comprime (objetivo < 300 KB, calidad inicial 0.85, salida WebP/JPEG) y devuelve un `File` listo para subir a Storage; la URL pública resultante se persiste en `preguntas.imagen_url`.
- Render: usar `src/components/shared/ResilientImage.tsx` para mostrar imágenes con manejo de error/reintento.
