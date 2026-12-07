-- Script SQL de Personalización (Gama de Colores y Avatares Editables)
-- Ejecutar en el SQL Editor de Supabase

-- 1. Tabla de configuración global de la plataforma (1 sola fila: id = 'default')
CREATE TABLE IF NOT EXISTS public.configuracion_plataforma (
  id TEXT PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  color_primario TEXT NOT NULL DEFAULT '#4338ca',
  color_primario_hover TEXT NOT NULL DEFAULT '#3730a3',
  color_acento_suave TEXT NOT NULL DEFAULT '#eef2ff',
  color_acento_texto TEXT NOT NULL DEFAULT '#3730a3',
  color_fondo TEXT NOT NULL DEFAULT '#f8fafc',
  color_superficie TEXT NOT NULL DEFAULT '#ffffff',
  color_texto TEXT NOT NULL DEFAULT '#0f172a',
  avatar_advertencia_url TEXT,
  avatar_duda_url TEXT,
  avatar_exito_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insertar fila inicial por defecto si no existe
INSERT INTO public.configuracion_plataforma (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- Habilitar RLS en configuracion_plataforma
ALTER TABLE public.configuracion_plataforma ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para configuracion_plataforma
DROP POLICY IF EXISTS "Publico lee configuracion" ON public.configuracion_plataforma;
CREATE POLICY "Publico lee configuracion"
  ON public.configuracion_plataforma
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin actualiza configuracion" ON public.configuracion_plataforma;
CREATE POLICY "Admin actualiza configuracion"
  ON public.configuracion_plataforma
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 2. Bucket público de Storage para los 3 avatares personalizados de la tutora
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatar-tutora',
  'avatar-tutora',
  true,
  1048576, -- 1 MB máximo por archivo
  ARRAY['image/png', 'image/webp', 'image/svg+xml', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Políticas RLS en storage.objects para el bucket avatar-tutora
DROP POLICY IF EXISTS "Publico ve avatares tutora" ON storage.objects;
CREATE POLICY "Publico ve avatares tutora"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'avatar-tutora');

DROP POLICY IF EXISTS "Admin sube avatares tutora" ON storage.objects;
CREATE POLICY "Admin sube avatares tutora"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'avatar-tutora');

DROP POLICY IF EXISTS "Admin actualiza avatares tutora" ON storage.objects;
CREATE POLICY "Admin actualiza avatares tutora"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'avatar-tutora')
  WITH CHECK (bucket_id = 'avatar-tutora');

DROP POLICY IF EXISTS "Admin elimina avatares tutora" ON storage.objects;
CREATE POLICY "Admin elimina avatares tutora"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'avatar-tutora');
