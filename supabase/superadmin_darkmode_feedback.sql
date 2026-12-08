-- Migración idempotente: Planes, Estados, Buzón de Tutores, Avisos Globales y Superadmin
-- IMPORTANTE: Reemplaza 'tu-correo-superadmin@gmail.com' en la función es_superadmin()
-- con el mismo correo que configures en NEXT_PUBLIC_SUPERADMIN_EMAIL.

-- ============================================================================
-- 1. COLUMNAS DE SUSCRIPCIÓN EN configuracion_plataforma
-- ============================================================================

DO $$
DECLARE
  had_plan_col BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'configuracion_plataforma'
      AND column_name = 'plan'
  ) INTO had_plan_col;

  ALTER TABLE public.configuracion_plataforma
    ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'basico',
    ADD COLUMN IF NOT EXISTS estado_cuenta TEXT NOT NULL DEFAULT 'activo',
    ADD COLUMN IF NOT EXISTS fecha_vencimiento DATE,
    ADD COLUMN IF NOT EXISTS email_tutor TEXT;

  -- Primera ejecución: marcar todas las cuentas previas existentes como 'pro' y 'activo'
  IF NOT had_plan_col THEN
    UPDATE public.configuracion_plataforma
    SET plan = 'pro',
        estado_cuenta = 'activo';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'configuracion_plataforma_plan_check'
  ) THEN
    ALTER TABLE public.configuracion_plataforma
      ADD CONSTRAINT configuracion_plataforma_plan_check
      CHECK (plan IN ('basico', 'pro'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'configuracion_plataforma_estado_cuenta_check'
  ) THEN
    ALTER TABLE public.configuracion_plataforma
      ADD CONSTRAINT configuracion_plataforma_estado_cuenta_check
      CHECK (estado_cuenta IN ('activo', 'suspendido'));
  END IF;
END $$;

-- ============================================================================
-- 2. TABLAS feedback_tutores Y avisos_globales
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.feedback_tutores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  email_tutor TEXT,
  nombre_marca TEXT,
  categoria TEXT NOT NULL DEFAULT 'Sugerencia'
    CHECK (categoria IN ('Error / Bug', 'Sugerencia', 'Consulta')),
  mensaje TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Pendiente'
    CHECK (estado IN ('Pendiente', 'En revisión', 'Implementado')),
  respuesta_admin TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS feedback_tutores_tutor_id_idx
  ON public.feedback_tutores (tutor_id);

CREATE TABLE IF NOT EXISTS public.avisos_globales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. FUNCIÓN HELPER PARA SUPERADMIN (auth.jwt() ->> 'email')
-- ============================================================================

CREATE OR REPLACE FUNCTION public.es_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT LOWER(COALESCE(auth.jwt() ->> 'email', '')) = LOWER('tu-correo-superadmin@gmail.com');
$$;

-- ============================================================================
-- 4. POLÍTICAS RLS PARA TUTORES Y SUPERADMIN
-- ============================================================================

-- feedback_tutores
ALTER TABLE public.feedback_tutores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tutores gestionan su feedback" ON public.feedback_tutores;
CREATE POLICY "Tutores gestionan su feedback"
  ON public.feedback_tutores
  FOR ALL
  TO authenticated
  USING (tutor_id = auth.uid())
  WITH CHECK (tutor_id = auth.uid());

DROP POLICY IF EXISTS "Superadmin administra todo feedback_tutores" ON public.feedback_tutores;
CREATE POLICY "Superadmin administra todo feedback_tutores"
  ON public.feedback_tutores
  FOR ALL
  TO authenticated
  USING (public.es_superadmin())
  WITH CHECK (public.es_superadmin());

-- avisos_globales
ALTER TABLE public.avisos_globales ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tutores leen avisos activos" ON public.avisos_globales;
CREATE POLICY "Tutores leen avisos activos"
  ON public.avisos_globales
  FOR SELECT
  TO authenticated
  USING (activo = TRUE);

DROP POLICY IF EXISTS "Superadmin administra todos avisos_globales" ON public.avisos_globales;
CREATE POLICY "Superadmin administra todos avisos_globales"
  ON public.avisos_globales
  FOR ALL
  TO authenticated
  USING (public.es_superadmin())
  WITH CHECK (public.es_superadmin());

-- configuracion_plataforma
DROP POLICY IF EXISTS "Superadmin administra toda configuracion_plataforma" ON public.configuracion_plataforma;
CREATE POLICY "Superadmin administra toda configuracion_plataforma"
  ON public.configuracion_plataforma
  FOR ALL
  TO authenticated
  USING (public.es_superadmin())
  WITH CHECK (public.es_superadmin());

-- simulacros
DROP POLICY IF EXISTS "Superadmin administra todos simulacros" ON public.simulacros;
CREATE POLICY "Superadmin administra todos simulacros"
  ON public.simulacros
  FOR ALL
  TO authenticated
  USING (public.es_superadmin())
  WITH CHECK (public.es_superadmin());

-- entregas_alumnos (y compatibilidad si existiera tabla intentos)
DROP POLICY IF EXISTS "Superadmin administra todas entregas_alumnos" ON public.entregas_alumnos;
CREATE POLICY "Superadmin administra todas entregas_alumnos"
  ON public.entregas_alumnos
  FOR ALL
  TO authenticated
  USING (public.es_superadmin())
  WITH CHECK (public.es_superadmin());

DROP POLICY IF EXISTS "Superadmin administra todos bloques" ON public.bloques;
CREATE POLICY "Superadmin administra todos bloques"
  ON public.bloques
  FOR ALL
  TO authenticated
  USING (public.es_superadmin())
  WITH CHECK (public.es_superadmin());

DROP POLICY IF EXISTS "Superadmin administra todas preguntas" ON public.preguntas;
CREATE POLICY "Superadmin administra todas preguntas"
  ON public.preguntas
  FOR ALL
  TO authenticated
  USING (public.es_superadmin())
  WITH CHECK (public.es_superadmin());

DROP POLICY IF EXISTS "Superadmin administra todo padron_habilitados" ON public.padron_habilitados;
CREATE POLICY "Superadmin administra todo padron_habilitados"
  ON public.padron_habilitados
  FOR ALL
  TO authenticated
  USING (public.es_superadmin())
  WITH CHECK (public.es_superadmin());

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'intentos'
  ) THEN
    EXECUTE 'ALTER TABLE public.intentos ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Superadmin administra todos intentos" ON public.intentos';
    EXECUTE 'CREATE POLICY "Superadmin administra todos intentos" ON public.intentos FOR ALL TO authenticated USING (public.es_superadmin()) WITH CHECK (public.es_superadmin())';
  END IF;
END $$;
