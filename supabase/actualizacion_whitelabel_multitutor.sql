-- Migración idempotente: Marca Blanca Total, Limpieza de Simulacros/Intentos y Soporte Multi-Tutor
-- Ejecutar en el SQL Editor de Supabase

-- ============================================================================
-- 1. ACTUALIZACIÓN DE configuracion_plataforma (Marca Blanca + Multi-Tutor)
-- ============================================================================

-- Quitar restricción CHECK (id = 'default') si existía, para permitir 1 fila por tutor
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'configuracion_plataforma'
      AND c.contype = 'c'
  ) LOOP
    EXECUTE format('ALTER TABLE public.configuracion_plataforma DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.configuracion_plataforma
  ADD COLUMN IF NOT EXISTS nombre_marca TEXT NOT NULL DEFAULT 'Plataforma de Simulacros',
  ADD COLUMN IF NOT EXISTS subtitulo_marca TEXT NOT NULL DEFAULT 'Evaluación Virtual',
  ADD COLUMN IF NOT EXISTS mensaje_advertencia TEXT NOT NULL DEFAULT 'Lee atentamente las reglas anti-trampa antes de comenzar. Cualquier salida de la pestaña reinicia tu examen en la pregunta 1.',
  ADD COLUMN IF NOT EXISTS mensaje_exito TEXT NOT NULL DEFAULT 'Tus respuestas fueron registradas correctamente. Tu tutoría publicará las actas oficiales al culminar la jornada.',
  ADD COLUMN IF NOT EXISTS tutor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS configuracion_plataforma_tutor_id_uidx
  ON public.configuracion_plataforma (tutor_id)
  WHERE tutor_id IS NOT NULL;

INSERT INTO public.configuracion_plataforma (id, nombre_marca, subtitulo_marca)
VALUES ('default', 'Plataforma de Simulacros', 'Evaluación Virtual')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.configuracion_plataforma ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Publico lee configuracion" ON public.configuracion_plataforma;
CREATE POLICY "Publico lee configuracion"
  ON public.configuracion_plataforma
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin actualiza configuracion" ON public.configuracion_plataforma;
DROP POLICY IF EXISTS "Tutores gestionan su configuracion" ON public.configuracion_plataforma;
CREATE POLICY "Tutores gestionan su configuracion"
  ON public.configuracion_plataforma
  FOR ALL
  TO authenticated
  USING (tutor_id = auth.uid() OR tutor_id IS NULL)
  WITH CHECK (tutor_id = auth.uid() OR tutor_id IS NULL);

-- ============================================================================
-- 2. SOPORTE MULTI-TUTOR Y POLÍTICAS DE BORRADO/EDICIÓN EN simulacros
-- ============================================================================

ALTER TABLE public.simulacros
  ADD COLUMN IF NOT EXISTS tutor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS simulacros_tutor_id_idx
  ON public.simulacros (tutor_id);

ALTER TABLE public.simulacros ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Publico lee simulacros" ON public.simulacros;
CREATE POLICY "Publico lee simulacros"
  ON public.simulacros
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Tutores crean simulacros" ON public.simulacros;
CREATE POLICY "Tutores crean simulacros"
  ON public.simulacros
  FOR INSERT
  TO authenticated
  WITH CHECK (tutor_id = auth.uid() OR tutor_id IS NULL);

DROP POLICY IF EXISTS "Tutores actualizan simulacros" ON public.simulacros;
CREATE POLICY "Tutores actualizan simulacros"
  ON public.simulacros
  FOR UPDATE
  TO authenticated
  USING (tutor_id = auth.uid() OR tutor_id IS NULL)
  WITH CHECK (tutor_id = auth.uid() OR tutor_id IS NULL);

DROP POLICY IF EXISTS "Tutores eliminan simulacros" ON public.simulacros;
CREATE POLICY "Tutores eliminan simulacros"
  ON public.simulacros
  FOR DELETE
  TO authenticated
  USING (tutor_id = auth.uid() OR tutor_id IS NULL);

-- ============================================================================
-- 3. POLÍTICAS RLS PARA bloques, preguntas, padron_habilitados Y entregas_alumnos
-- ============================================================================

ALTER TABLE public.bloques ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tutores gestionan bloques" ON public.bloques;
CREATE POLICY "Tutores gestionan bloques"
  ON public.bloques
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = bloques.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = bloques.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  );

ALTER TABLE public.preguntas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tutores gestionan preguntas" ON public.preguntas;
CREATE POLICY "Tutores gestionan preguntas"
  ON public.preguntas
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = preguntas.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = preguntas.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  );

ALTER TABLE public.padron_habilitados ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tutores gestionan padron" ON public.padron_habilitados;
CREATE POLICY "Tutores gestionan padron"
  ON public.padron_habilitados
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = padron_habilitados.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = padron_habilitados.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  );

ALTER TABLE public.entregas_alumnos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tutores actualizan entregas" ON public.entregas_alumnos;
CREATE POLICY "Tutores actualizan entregas"
  ON public.entregas_alumnos
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = entregas_alumnos.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = entregas_alumnos.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  );

DROP POLICY IF EXISTS "Tutores eliminan entregas" ON public.entregas_alumnos;
CREATE POLICY "Tutores eliminan entregas"
  ON public.entregas_alumnos
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.simulacros s
      WHERE s.id = entregas_alumnos.simulacro_id
        AND (s.tutor_id = auth.uid() OR s.tutor_id IS NULL)
    )
  );
