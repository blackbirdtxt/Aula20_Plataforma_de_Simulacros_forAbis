-- Migración idempotente: Modalidad Presencial/Virtual, Ingreso Tardío y Realtime

ALTER TABLE public.simulacros
  ADD COLUMN IF NOT EXISTS modalidad TEXT NOT NULL DEFAULT 'presencial';

ALTER TABLE public.entregas_alumnos
  ADD COLUMN IF NOT EXISTS ingreso_tardio BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS minutos_retraso INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.simulacros;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.entregas_alumnos;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bloques;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.preguntas;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;
