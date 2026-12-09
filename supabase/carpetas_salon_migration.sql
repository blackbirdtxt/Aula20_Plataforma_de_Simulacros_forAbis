-- Migración idempotente: Carpetas estilo Classroom y Salón en simulacros

CREATE TABLE IF NOT EXISTS public.carpetas_simulacros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id UUID NOT NULL,
  nombre TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#4338ca',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.simulacros
  ADD COLUMN IF NOT EXISTS carpeta_id UUID REFERENCES public.carpetas_simulacros(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS salon TEXT;

CREATE INDEX IF NOT EXISTS idx_carpetas_simulacros_tutor_id
  ON public.carpetas_simulacros(tutor_id);

CREATE INDEX IF NOT EXISTS idx_simulacros_carpeta_id
  ON public.simulacros(carpeta_id);

ALTER TABLE public.carpetas_simulacros ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'carpetas_simulacros'
      AND policyname = 'carpetas_simulacros_tutor_all'
  ) THEN
    CREATE POLICY carpetas_simulacros_tutor_all
      ON public.carpetas_simulacros
      FOR ALL
      USING (auth.uid() = tutor_id)
      WITH CHECK (auth.uid() = tutor_id);
  END IF;
END $$;
