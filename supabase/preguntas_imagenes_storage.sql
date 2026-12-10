-- Bucket e infraestructura para imágenes de preguntas (gráficos/fórmulas)
-- Ejecutar en el SQL Editor de Supabase.

-- 1. Asegurar la columna imagen_url en la tabla preguntas
ALTER TABLE public.preguntas
  ADD COLUMN IF NOT EXISTS imagen_url TEXT;

-- 2. Bucket público para imágenes de preguntas
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'preguntas-img',
  'preguntas-img',
  true,
  2097152, -- 2 MB máximo por archivo (el cliente comprime a < 300 KB)
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Políticas RLS en storage.objects para el bucket preguntas-img
DROP POLICY IF EXISTS "Publico ve imagenes de preguntas" ON storage.objects;
CREATE POLICY "Publico ve imagenes de preguntas"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'preguntas-img');

DROP POLICY IF EXISTS "Tutores suben imagenes de preguntas" ON storage.objects;
CREATE POLICY "Tutores suben imagenes de preguntas"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'preguntas-img');

DROP POLICY IF EXISTS "Tutores actualizan imagenes de preguntas" ON storage.objects;
CREATE POLICY "Tutores actualizan imagenes de preguntas"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'preguntas-img')
  WITH CHECK (bucket_id = 'preguntas-img');

DROP POLICY IF EXISTS "Tutores eliminan imagenes de preguntas" ON storage.objects;
CREATE POLICY "Tutores eliminan imagenes de preguntas"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'preguntas-img');
