-- ============================================================================
-- seed_demo.sql — Cuenta Demo comercial de AbiBee Studios
-- ----------------------------------------------------------------------------
-- Propósito: poblar (o reiniciar limpiamente) la cuenta demo@abibee.pe con
-- datos realistas para presentaciones comerciales: carpetas, simulacros,
-- preguntas, claves, puntajes y 22 intentos de alumnos finalizados.
--
-- ✔ Idempotente: puede ejecutarse N veces; siempre deja el mismo estado.
-- ✔ Reinicio limpio: elimina SOLO los registros del user_id demo, sin tocar
--   datos de otras cuentas.
-- ✔ Compatible con el modelo de la app:
--   · carpetas_simulacros (tutor_id, nombre, color)
--   · simulacros (titulo, slug, area, fecha_inicio, duracion_minutos,
--     modalidad, restringir_padron, mostrar_resultados_alumno, tutor_id,
--     carpeta_id, salon)  — NO tiene columna "estado": el estado se calcula
--     con fecha_inicio + duración, por lo que el "borrador" se representa
--     como un simulacro PROGRAMADO a futuro, aún editable.
--   · bloques (puntos_favor, puntos_contra, puntos_blanco)
--   · preguntas (alternativas jsonb con _curso, clave_correcta)
--   · entregas_alumnos (respuestas jsonb, detalle_bloques jsonb,
--     puntaje_total, totales, reinicios_antitrampa, ingreso_tardio,
--     minutos_retraso, enviado_at)  — puntajes calculados con la MISMA
--     fórmula de src/lib/scoreCalculator.ts (ronda estándar).
--   · configuracion_plataforma (plan 'pro', estado 'activo')
--
-- Credenciales si la app crea el usuario por primera vez:
--   email: demo@abibee.pe  ·  contraseña: Demo2026*
--
-- Ejecutar en Supabase → SQL Editor (rol admin/service, bypasea RLS).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Funciones temporales de apoyo (solo viven durante esta sesión de SQL)
-- ----------------------------------------------------------------------------

-- Arma el jsonb `alternativas` de una pregunta (A–E + curso para KPIs).
CREATE OR REPLACE FUNCTION pg_temp.seed_alt(
  p_a text, p_b text, p_c text, p_d text, p_e text, p_curso text
) RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $fn$
  SELECT jsonb_build_object(
    'A', p_a, 'B', p_b, 'C', p_c, 'D', p_d, 'E', p_e,
    '_curso', NULLIF(p_curso, '')
  );
$fn$;

-- Elige una letra INCORRECTA determinista (jamás igual a la clave).
CREATE OR REPLACE FUNCTION pg_temp.seed_wrong_letter(
  p_clave text,
  p_shift integer
) RETURNS text
LANGUAGE sql
IMMUTABLE
AS $fn$
  SELECT (ARRAY['A', 'B', 'C', 'D', 'E'])[
    ((strpos('ABCDE', p_clave) - 1 + 1 + (p_shift % 3)) % 5) + 1
  ];
$fn$;

-- Réplica EXACTA de calculateExamScore() para simulacros estándar
-- (sin _pesos_unac, sin actitudinales): suma puntos_favor/contra/blanco
-- por bloque y arma `detalle_bloques` con desglose por curso.
CREATE OR REPLACE FUNCTION pg_temp.seed_calc_standard(
  p_simulacro_id uuid,
  p_respuestas jsonb
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $calc$
DECLARE
  r_bloque record;
  r_preg   record;
  v_answer text;
  v_q_pts  numeric;
  v_bq     integer;
  v_bm     integer;
  v_bb     integer;

  v_total   numeric := 0;
  v_buenas  integer := 0;
  v_malas   integer := 0;
  v_blancos integer := 0;
  v_detalle jsonb   := '[]'::jsonb;
BEGIN
  FOR r_bloque IN
    SELECT id, nombre, orden, puntos_favor, puntos_contra, puntos_blanco
    FROM public.bloques
    WHERE simulacro_id = p_simulacro_id
    ORDER BY orden
  LOOP
    DECLARE
      v_b_buenas  integer := 0;
      v_b_malas   integer := 0;
      v_b_blancos integer := 0;
      v_b_pts     numeric := 0;
      v_cursos    jsonb   := '{}'::jsonb;
    BEGIN
      FOR r_preg IN
        SELECT numero_pregunta,
               clave_correcta,
               COALESCE(alternativas ->> '_curso', '') AS curso
        FROM public.preguntas
        WHERE simulacro_id = p_simulacro_id
          AND bloque_id = r_bloque.id
        ORDER BY numero_pregunta
      LOOP
        v_answer := p_respuestas ->> r_preg.numero_pregunta::text;
        v_bq := 0; v_bm := 0; v_bb := 0;

        IF v_answer IS NULL OR v_answer NOT IN ('A', 'B', 'C', 'D', 'E') THEN
          v_bb := 1;
          v_q_pts := r_bloque.puntos_blanco;
        ELSIF v_answer = r_preg.clave_correcta THEN
          v_bq := 1;
          v_q_pts := r_bloque.puntos_favor;
        ELSE
          v_bm := 1;
          v_q_pts := r_bloque.puntos_contra;
        END IF;

        v_b_buenas  := v_b_buenas + v_bq;
        v_b_malas   := v_b_malas + v_bm;
        v_b_blancos := v_b_blancos + v_bb;
        v_b_pts     := v_b_pts + v_q_pts;

        IF r_preg.curso <> '' THEN
          DECLARE
            v_prev jsonb := COALESCE(
              v_cursos -> r_preg.curso,
              jsonb_build_object(
                'curso', r_preg.curso, 'buenas', 0, 'malas', 0,
                'blancos', 0, 'puntaje', 0
              )
            );
          BEGIN
            v_cursos := jsonb_set(
              v_cursos,
              ARRAY[r_preg.curso],
              jsonb_build_object(
                'curso',   r_preg.curso,
                'buenas',  (v_prev ->> 'buenas')::int + v_bq,
                'malas',   (v_prev ->> 'malas')::int + v_bm,
                'blancos', (v_prev ->> 'blancos')::int + v_bb,
                'puntaje', round(((v_prev ->> 'puntaje')::numeric + v_q_pts)::numeric, 3)
              ),
              true
            );
          END;
        END IF;
      END LOOP;

      v_detalle := v_detalle || jsonb_build_object(
        'bloque_id', r_bloque.id,
        'nombre',    r_bloque.nombre,
        'orden',     r_bloque.orden,
        'buenas',    v_b_buenas,
        'malas',     v_b_malas,
        'blancos',   v_b_blancos,
        'puntaje',   round(v_b_pts, 3),
        'cursos', COALESCE(
          (SELECT jsonb_agg(value ORDER BY key) FROM jsonb_each(v_cursos)),
          '[]'::jsonb
        )
      );

      v_total   := v_total + v_b_pts;
      v_buenas  := v_buenas + v_b_buenas;
      v_malas   := v_malas + v_b_malas;
      v_blancos := v_blancos + v_b_blancos;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'puntaje_total',  round(v_total, 3),
    'total_buenas',   v_buenas,
    'total_malas',    v_malas,
    'total_blancos',  v_blancos,
    'detalle_bloques', v_detalle
  );
END;
$calc$;

-- ----------------------------------------------------------------------------
-- Cuerpo principal del seed
-- ----------------------------------------------------------------------------
DO $seed$
DECLARE
  v_tutor uuid;
  v_now   timestamptz := now();

  v_carpeta1 uuid;
  v_carpeta2 uuid;
  v_carpeta3 uuid;

  v_sim1 uuid;
  v_sim2 uuid;
  v_sim3 uuid;

  v_b1_1 uuid; v_b1_2 uuid; v_b1_3 uuid; v_b1_4 uuid; -- bloques simulacro 1
  v_b2_1 uuid;                                        -- bloque simulacro 2
  v_b3_1 uuid;                                        -- bloque simulacro 3

  v_sim1_inicio timestamptz :=
    (date_trunc('day', v_now AT TIME ZONE 'America/Lima') AT TIME ZONE 'America/Lima')
    - interval '9 days' + interval '14 hours';

  v_nombres text[] := ARRAY[
    'Valeria Campos Ríos', 'Diego Huamán Torres', 'Kiara Salazar Mendoza',
    'Sebastián Quispe Rojas', 'Adriana Flores Castro', 'Mateo Chávez Vargas',
    'Lucía Ramírez Peña', 'Joaquín Medina Cruz', 'Antonella Vásquez Luna',
    'Renato Cáceres Silva', 'Camila Ortiz Delgado', 'Fabrizio Paredes Núñez',
    'Ximena Aguilar Ríos', 'Therry Gonzales Acuña', 'Milagros Béjar Herrera',
    'Ángel Tello Carhuancho', 'Brianna Mendoza Pinedo', 'Gustavo Farfán Ochoa',
    'Dayana Cueva Lemus', 'Piero Alarcón Bustos', 'Samantha Vilcapoma León',
    'Rodrigo Espinoza Cano'
  ];

  -- Claves oficiales del Simulacro 1 (preguntas 1..20)
  v_claves1 text[] := ARRAY[
    'C','B','C','D','D',  -- Raz. Matemático
    'B','C','B','C','B',  -- Raz. Verbal
    'C','A','A','B','D',  -- Aritmética
    'B','C','D','B','C'   -- Física / Química
  ];

  v_i       integer;
  v_q       integer;
  v_nombre  text;
  v_dni     text;
  v_aula    text;
  v_skill   integer;
  v_base    integer;
  v_fail    integer;
  v_roll    integer;
  v_clave   text;
  v_resp    jsonb;
  v_calc    jsonb;
  v_enviado timestamptz;
BEGIN
  -- ------------------------------------------------------------------
  -- 0. Localizar (o crear) al usuario demo y actualizar sus metadatos
  -- ------------------------------------------------------------------
  SELECT id INTO v_tutor
  FROM auth.users
  WHERE email = 'demo@abibee.pe'
  LIMIT 1;

  IF v_tutor IS NULL THEN
    -- Creación automática (solo si nunca existió) para que el seed sea
    -- "llave en mano" en cualquier proyecto Supabase nuevo.
    INSERT INTO auth.users (
      instance_id, id, aud, role, email,
      encrypted_password, email_confirmed_at, last_sign_in_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      gen_random_uuid(),
      'authenticated',
      'authenticated',
      'demo@abibee.pe',
      extensions.crypt('Demo2026*', extensions.gen_salt('bf')),
      v_now, v_now,
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"is_demo": true, "full_name": "Tutor Invitado (Demo)"}'::jsonb,
      v_now, v_now
    )
    RETURNING id INTO v_tutor;

    INSERT INTO auth.identities (
      id, user_id, provider_id, identity_data,
      last_sign_in_at, created_at, updated_at
    )
    VALUES (
      v_tutor::text, v_tutor, 'email',
      jsonb_build_object(
        'sub', v_tutor::text,
        'email', 'demo@abibee.pe',
        'email_verified', true
      ),
      v_now, v_now, v_now
    )
    ON CONFLICT (provider_id, id) DO NOTHING;
  END IF;

  -- 1. Metadatos: is_demo + nombre completo (insignia y despedida de la app)
  UPDATE auth.users
  SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb)
        || '{"is_demo": true, "full_name": "Tutor Invitado (Demo)"}'::jsonb,
      updated_at = v_now
  WHERE id = v_tutor;

  -- ------------------------------------------------------------------
  -- 2. Reinicio limpio: borrar SOLO los datos del usuario demo
  --    (orden seguro por claves foráneas)
  -- ------------------------------------------------------------------
  DELETE FROM public.entregas_alumnos
  WHERE simulacro_id IN (SELECT id FROM public.simulacros WHERE tutor_id = v_tutor);
  DELETE FROM public.padron_habilitados
  WHERE simulacro_id IN (SELECT id FROM public.simulacros WHERE tutor_id = v_tutor);
  DELETE FROM public.preguntas
  WHERE simulacro_id IN (SELECT id FROM public.simulacros WHERE tutor_id = v_tutor);
  DELETE FROM public.bloques
  WHERE simulacro_id IN (SELECT id FROM public.simulacros WHERE tutor_id = v_tutor);
  DELETE FROM public.simulacros WHERE tutor_id = v_tutor;
  DELETE FROM public.carpetas_simulacros WHERE tutor_id = v_tutor;
  DELETE FROM public.configuracion_plataforma WHERE tutor_id = v_tutor;

  -- ------------------------------------------------------------------
  -- 3. Carpetas realistas (colores de la paleta oficial FOLDER_COLORS)
  -- ------------------------------------------------------------------
  INSERT INTO public.carpetas_simulacros (tutor_id, nombre, color, created_at)
  VALUES (v_tutor, 'Ciclo Admisión 2026',   '#4338ca', v_now - interval '20 days')
  RETURNING id INTO v_carpeta1;

  INSERT INTO public.carpetas_simulacros (tutor_id, nombre, color, created_at)
  VALUES (v_tutor, 'Repaso Semanal',        '#059669', v_now - interval '14 days')
  RETURNING id INTO v_carpeta2;

  INSERT INTO public.carpetas_simulacros (tutor_id, nombre, color, created_at)
  VALUES (v_tutor, 'Evaluaciones Rápidas',  '#d97706', v_now - interval '7 days')
  RETURNING id INTO v_carpeta3;

  -- ------------------------------------------------------------------
  -- 4. SIMULACRO 1 — FINALIZADO (aplicado hace 9 días, 180 min)
  --    20 preguntas · 4 bloques · 22 intentos de alumnos
  -- ------------------------------------------------------------------
  INSERT INTO public.simulacros (
    titulo, slug, area, fecha_inicio, duracion_minutos, modalidad,
    restringir_padron, mostrar_resultados_alumno, tutor_id, carpeta_id, salon, created_at
  ) VALUES (
    'Simulacro Integral de Admisión N.º 1', 'demo-simulacro-integral-1', 'GENERAL',
    v_sim1_inicio, 180, 'presencial', false, true, v_tutor, v_carpeta1,
    '5.º A y B', v_now - interval '12 days'
  )
  RETURNING id INTO v_sim1;

  INSERT INTO public.bloques (simulacro_id, nombre, orden, puntos_favor, puntos_contra, puntos_blanco)
  VALUES (v_sim1, 'Raz. Matemático',   1, 4, -1, 0) RETURNING id INTO v_b1_1;
  INSERT INTO public.bloques (simulacro_id, nombre, orden, puntos_favor, puntos_contra, puntos_blanco)
  VALUES (v_sim1, 'Raz. Verbal',       2, 4, -1, 0) RETURNING id INTO v_b1_2;
  INSERT INTO public.bloques (simulacro_id, nombre, orden, puntos_favor, puntos_contra, puntos_blanco)
  VALUES (v_sim1, 'Aritmética',        3, 4, -1, 0) RETURNING id INTO v_b1_3;
  INSERT INTO public.bloques (simulacro_id, nombre, orden, puntos_favor, puntos_contra, puntos_blanco)
  VALUES (v_sim1, 'Física y Química',  4, 3, -1, 0) RETURNING id INTO v_b1_4;

  INSERT INTO public.preguntas (
    simulacro_id, bloque_id, numero_pregunta, origen_proceso, enunciado,
    imagen_url, alternativas, clave_correcta
  ) VALUES
    (v_sim1, v_b1_1,  1, 'Seed Demo', 'Si 2x + 3 = 11, ¿cuál es el valor de x?', NULL,
     pg_temp.seed_alt('2', '3', '4', '5', '6', 'Raz. Matemático'), 'C'),
    (v_sim1, v_b1_1,  2, 'Seed Demo', 'Completa la serie: 2, 6, 12, 20, 30, …', NULL,
     pg_temp.seed_alt('36', '42', '40', '44', '46', 'Raz. Matemático'), 'B'),
    (v_sim1, v_b1_1,  3, 'Seed Demo', 'En una reunión, cada asistente saluda una vez a cada uno de los demás. Si en total hubo 66 saludos, ¿cuántas personas asistieron?', NULL,
     pg_temp.seed_alt('10', '11', '12', '13', '14', 'Raz. Matemático'), 'C'),
    (v_sim1, v_b1_1,  4, 'Seed Demo', 'Si 5 operarios pintan una pared en 12 días, ¿en cuántos días la pintarán 10 operarios con el mismo rendimiento?', NULL,
     pg_temp.seed_alt('4', '5', '7', '6', '8', 'Raz. Matemático'), 'D'),
    (v_sim1, v_b1_1,  5, 'Seed Demo', '¿Qué número continúa la serie: 1, 4, 9, 16, 25, …?', NULL,
     pg_temp.seed_alt('30', '34', '35', '36', '49', 'Raz. Matemático'), 'D'),

    (v_sim1, v_b1_2,  6, 'Seed Demo', 'Marca el sinónimo de EFÍMERO.', NULL,
     pg_temp.seed_alt('Duradero', 'Fugaz', 'Sólido', 'Frágil', 'Eterno', 'Raz. Verbal'), 'B'),
    (v_sim1, v_b1_2,  7, 'Seed Demo', 'Marca el antónimo de PROLÍFICO.', NULL,
     pg_temp.seed_alt('Fértil', 'Creador', 'Estéril', 'Abundante', 'Ingenioso', 'Raz. Verbal'), 'C'),
    (v_sim1, v_b1_2,  8, 'Seed Demo', 'La asamblea terminó en completo ______: todos hablaban a la vez y nadie se escuchaba.', NULL,
     pg_temp.seed_alt('Serenidad', 'Caos', 'Orden', 'Silencio', 'Acuerdo', 'Raz. Verbal'), 'B'),
    (v_sim1, v_b1_2,  9, 'Seed Demo', '¿Qué figura literaria predomina en: «Sus ojos son dos luceros»?', NULL,
     pg_temp.seed_alt('Símil', 'Hipérbole', 'Metáfora', 'Personificación', 'Onomatopeya', 'Raz. Verbal'), 'C'),
    (v_sim1, v_b1_2, 10, 'Seed Demo', '¿Cuál opción está escrita correctamente?', NULL,
     pg_temp.seed_alt('Excépto', 'Excepto', 'Ecsepto', 'Éxcepto', 'Exepto', 'Raz. Verbal'), 'B'),

    (v_sim1, v_b1_3, 11, 'Seed Demo', 'Si el 30% de un número es 45, ¿cuánto es el 70% de ese número?', NULL,
     pg_temp.seed_alt('95', '100', '105', '110', '115', 'Aritmética'), 'C'),
    (v_sim1, v_b1_3, 12, 'Seed Demo', '¿Cuál es el Máximo Común Divisor (MCD) de 36 y 48?', NULL,
     pg_temp.seed_alt('12', '6', '9', '18', '24', 'Aritmética'), 'A'),
    (v_sim1, v_b1_3, 13, 'Seed Demo', 'Un artículo cuesta S/ 200 y tiene un descuento del 15%. ¿Cuál es el precio final?', NULL,
     pg_temp.seed_alt('S/ 170', 'S/ 160', 'S/ 175', 'S/ 165', 'S/ 180', 'Aritmética'), 'A'),
    (v_sim1, v_b1_3, 14, 'Seed Demo', '¿Cuál es el promedio de 8, 10, 12 y 14?', NULL,
     pg_temp.seed_alt('10,5', '11', '10', '11,5', '12', 'Aritmética'), 'B'),
    (v_sim1, v_b1_3, 15, 'Seed Demo', 'Si 3/4 de un tanque equivalen a 120 litros, ¿cuántos litros contiene el tanque lleno?', NULL,
     pg_temp.seed_alt('140', '150', '155', '160', '180', 'Aritmética'), 'D'),

    (v_sim1, v_b1_4, 16, 'Seed Demo', '¿Cuál es la unidad de fuerza en el Sistema Internacional?', NULL,
     pg_temp.seed_alt('Joule', 'Newton', 'Watt', 'Pascal', 'Amperio', 'Física'), 'B'),
    (v_sim1, v_b1_4, 17, 'Seed Demo', 'Un móvil recorre 120 m en 20 s con MRU. ¿Cuál es su rapidez?', NULL,
     pg_temp.seed_alt('4 m/s', '5 m/s', '6 m/s', '8 m/s', '12 m/s', 'Física'), 'C'),
    (v_sim1, v_b1_4, 18, 'Seed Demo', 'Un cuerpo pasa de 2 m/s a 14 m/s en 3 s. ¿Cuál es el módulo de su aceleración?', NULL,
     pg_temp.seed_alt('3 m/s²', '3,5 m/s²', '4,5 m/s²', '4 m/s²', '5 m/s²', 'Física'), 'D'),
    (v_sim1, v_b1_4, 19, 'Seed Demo', '¿Cuál es la fórmula química del agua?', NULL,
     pg_temp.seed_alt('CO₂', 'H₂O', 'O₂', 'NaCl', 'CH₄', 'Química'), 'B'),
    (v_sim1, v_b1_4, 20, 'Seed Demo', '¿Cuál es el número atómico del oxígeno?', NULL,
     pg_temp.seed_alt('6', '7', '8', '9', '16', 'Química'), 'C');

  -- 22 intentos ya finalizados: perfiles mixtos, tiempos variados,
  -- fallos concentrados en las preguntas difíciles 3, 11 y 18.
  FOR v_i IN 0..21 LOOP
    v_nombre := v_nombres[v_i + 1];
    v_dni    := (71234500 + v_i * 3 + (v_i % 2))::text;
    v_aula   := CASE v_i % 4
                  WHEN 0 THEN '5.º "A" - Mañana'
                  WHEN 1 THEN '5.º "B" - Mañana'
                  WHEN 2 THEN '5.º "A" - Tarde'
                  ELSE        '5.º "B" - Tarde'
                END;

    -- Habilidad determinista del alumno (45 % a 94 % de acierto base)
    v_skill := 45 + ((v_i * 37) % 50);
    v_base  := 100 - v_skill;
    v_resp  := '{}'::jsonb;

    FOR v_q IN 1..20 LOOP
      v_clave := v_claves1[v_q];
      v_roll  := (v_i * 17 + v_q * 29 + ((v_i * v_q) % 7) * 11) % 100;

      IF v_q = 3 OR v_q = 11 OR v_q = 18 THEN
        -- Preguntas difíciles: aquí se concentran los errores (~60–95 %)
        v_fail := LEAST(95, v_base + 55);
      ELSE
        v_fail := v_base;
      END IF;

      IF v_roll < v_fail THEN
        IF (v_roll + v_i + v_q) % 11 = 0 THEN
          -- Deja en blanco (JSON null ⇒ blanco para la app)
          v_resp := v_resp || jsonb_build_object(v_q::text, NULL::text);
        ELSE
          v_resp := v_resp || jsonb_build_object(
            v_q::text,
            pg_temp.seed_wrong_letter(v_clave, (v_roll + v_q) % 3)
          );
        END IF;
      ELSE
        v_resp := v_resp || jsonb_build_object(v_q::text, v_clave);
      END IF;
    END LOOP;

    SELECT pg_temp.seed_calc_standard(v_sim1, v_resp) INTO v_calc;

    -- Tiempos de entrega variados: minutos 42 a 159 dentro del examen
    v_enviado := v_sim1_inicio + make_interval(mins => 42 + ((v_i * 37 + 13) % 118));

    INSERT INTO public.entregas_alumnos (
      simulacro_id, dni_codigo, nombre_completo, aula_turno,
      respuestas, detalle_bloques, puntaje_total,
      total_buenas, total_malas, total_blancos,
      reinicios_antitrampa, ingreso_tardio, minutos_retraso, enviado_at
    ) VALUES (
      v_sim1, v_dni, v_nombre, v_aula,
      v_resp,
      v_calc -> 'detalle_bloques',
      (v_calc ->> 'puntaje_total')::numeric,
      (v_calc ->> 'total_buenas')::int,
      (v_calc ->> 'total_malas')::int,
      (v_calc ->> 'total_blancos')::int,
      CASE WHEN v_i IN (5, 13) THEN 1 ELSE 0 END,   -- 2 alumnos con alerta antitrampa
      false, 0, v_enviado
    );
  END LOOP;

  -- ------------------------------------------------------------------
  -- 5. SIMULACRO 2 — EN CURSO (virtual, iniciado hace 20 min, 180 min)
  --    8 preguntas cortas para probar el enlace de AbiBee Eval en vivo
  -- ------------------------------------------------------------------
  INSERT INTO public.simulacros (
    titulo, slug, area, fecha_inicio, duracion_minutos, modalidad,
    restringir_padron, mostrar_resultados_alumno, tutor_id, carpeta_id, salon, created_at
  ) VALUES (
    'Evaluación Rápida en Vivo (Demo)', 'demo-evaluacion-rapida', 'GENERAL',
    v_now - interval '20 minutes', 180, 'virtual',
    false, false, v_tutor, v_carpeta3, NULL, v_now - interval '2 days'
  )
  RETURNING id INTO v_sim2;

  INSERT INTO public.bloques (simulacro_id, nombre, orden, puntos_favor, puntos_contra, puntos_blanco)
  VALUES (v_sim2, 'Evaluación Rápida', 1, 4, -1, 0) RETURNING id INTO v_b2_1;

  INSERT INTO public.preguntas (
    simulacro_id, bloque_id, numero_pregunta, origen_proceso, enunciado,
    imagen_url, alternativas, clave_correcta
  ) VALUES
    (v_sim2, v_b2_1, 1, 'Seed Demo', '¿Cuánto es 15 + 27?', NULL,
     pg_temp.seed_alt('32', '42', '52', '40', '43', 'Aritmética'), 'B'),
    (v_sim2, v_b2_1, 2, 'Seed Demo', 'Marca el antónimo de ANTIGUO.', NULL,
     pg_temp.seed_alt('Viejo', 'Remoto', 'Moderno', 'Añejo', 'Histórico', 'Raz. Verbal'), 'C'),
    (v_sim2, v_b2_1, 3, 'Seed Demo', '¿Cuánto es 7 × 8?', NULL,
     pg_temp.seed_alt('54', '48', '64', '56', '58', 'Aritmética'), 'D'),
    (v_sim2, v_b2_1, 4, 'Seed Demo', 'Completa la serie: 3, 6, 9, 12, …', NULL,
     pg_temp.seed_alt('13', '14', '15', '16', '18', 'Raz. Matemático'), 'C'),
    (v_sim2, v_b2_1, 5, 'Seed Demo', '¿Cuál opción es sinónimo de RÁPIDO?', NULL,
     pg_temp.seed_alt('Tardo', 'Veloz', 'Manso', 'Frío', 'Duro', 'Raz. Verbal'), 'B'),
    (v_sim2, v_b2_1, 6, 'Seed Demo', 'Si un cuaderno cuesta S/ 6, ¿cuánto cuestan 5 cuadernos?', NULL,
     pg_temp.seed_alt('24', '30', '32', '36', '35', 'Aritmética'), 'B'),
    (v_sim2, v_b2_1, 7, 'Seed Demo', 'Estado de la materia con volumen y forma propios.', NULL,
     pg_temp.seed_alt('Líquido', 'Gaseoso', 'Sólido', 'Plasma', 'Coloidal', 'Física'), 'C'),
    (v_sim2, v_b2_1, 8, 'Seed Demo', '¿Cuál palabra es aguda y está correctamente acentuada?', NULL,
     pg_temp.seed_alt('Cancion', 'Corazón', 'Arbol', 'Examen', 'Reloj', 'Raz. Verbal'), 'B');

  -- ------------------------------------------------------------------
  -- 6. SIMULACRO 3 — BORRADOR (la app no tiene columna de estado:
  --    se representa como PROGRAMADO a futuro, editable antes de compartir)
  -- ------------------------------------------------------------------
  INSERT INTO public.simulacros (
    titulo, slug, area, fecha_inicio, duracion_minutos, modalidad,
    restringir_padron, mostrar_resultados_alumno, tutor_id, carpeta_id, salon, created_at
  ) VALUES (
    'Simulacro de Práctica — Borrador', 'demo-borrador-practica', 'GENERAL',
    (date_trunc('day', v_now AT TIME ZONE 'America/Lima') AT TIME ZONE 'America/Lima')
      + interval '3 days' + interval '9 hours',
    120, 'presencial', false, false, v_tutor, v_carpeta2, NULL, v_now - interval '1 day'
  )
  RETURNING id INTO v_sim3;

  INSERT INTO public.bloques (simulacro_id, nombre, orden, puntos_favor, puntos_contra, puntos_blanco)
  VALUES (v_sim3, 'Bloque Único', 1, 4, -1, 0) RETURNING id INTO v_b3_1;

  INSERT INTO public.preguntas (
    simulacro_id, bloque_id, numero_pregunta, origen_proceso, enunciado,
    imagen_url, alternativas, clave_correcta
  ) VALUES
    (v_sim3, v_b3_1, 1, 'Seed Demo', '¿Cuánto es 9²?', NULL,
     pg_temp.seed_alt('72', '81', '83', '89', '99', 'Aritmética'), 'B'),
    (v_sim3, v_b3_1, 2, 'Seed Demo', 'Marca el sinónimo de INCIPIENTE.', NULL,
     pg_temp.seed_alt('Final', 'Avanzado', 'Naciente', 'Oculto', 'Lento', 'Raz. Verbal'), 'C'),
    (v_sim3, v_b3_1, 3, 'Seed Demo', '¿Cuál es el plural de «luz»?', NULL,
     pg_temp.seed_alt('Luzes', 'Luces', 'Lucies', 'Luceses', 'Luz', 'Raz. Verbal'), 'B'),
    (v_sim3, v_b3_1, 4, 'Seed Demo', '¿Qué planeta es conocido como el «planeta rojo»?', NULL,
     pg_temp.seed_alt('Venus', 'Júpiter', 'Saturno', 'Marte', 'Mercurio', 'Física'), 'D'),
    (v_sim3, v_b3_1, 5, 'Seed Demo', '¿Cuánto es el 25% de 80?', NULL,
     pg_temp.seed_alt('16', '18', '20', '22', '24', 'Aritmética'), 'C');

  -- ------------------------------------------------------------------
  -- 7. Configuración de la plataforma para la cuenta demo (Plan Pro)
  --    Tolerante si la migración de planes aún no se ejecutó.
  -- ------------------------------------------------------------------
  BEGIN
    INSERT INTO public.configuracion_plataforma (
      id, tutor_id, email_tutor,
      nombre_marca, subtitulo_marca, mensaje_advertencia, mensaje_exito,
      plan, estado_cuenta, fecha_vencimiento,
      color_primario, color_primario_hover, color_acento_suave, color_acento_texto,
      color_fondo, color_superficie, color_texto, updated_at
    ) VALUES (
      v_tutor::text, v_tutor, 'demo@abibee.pe',
      'AbiBee Studios · Demo', 'Cuenta Demo · Acceso Pro completo',
      'Lee atentamente las reglas anti-trampa antes de comenzar. Cualquier salida de la pestaña reinicia tu examen en la pregunta 1.',
      'Tus respuestas fueron registradas correctamente. ¡Gracias por probar AbiBee Eval en modo demo!',
      'pro', 'activo', DATE '2099-12-31',
      '#4338ca', '#3730a3', '#eef2ff', '#3730a3',
      '#f8fafc', '#ffffff', '#0f172a', v_now
    )
    ON CONFLICT (id) DO UPDATE SET
      tutor_id               = EXCLUDED.tutor_id,
      email_tutor            = EXCLUDED.email_tutor,
      nombre_marca           = EXCLUDED.nombre_marca,
      subtitulo_marca        = EXCLUDED.subtitulo_marca,
      mensaje_advertencia    = EXCLUDED.mensaje_advertencia,
      mensaje_exito          = EXCLUDED.mensaje_exito,
      plan                   = EXCLUDED.plan,
      estado_cuenta          = EXCLUDED.estado_cuenta,
      fecha_vencimiento      = EXCLUDED.fecha_vencimiento,
      color_primario         = EXCLUDED.color_primario,
      color_primario_hover   = EXCLUDED.color_primario_hover,
      color_acento_suave     = EXCLUDED.color_acento_suave,
      color_acento_texto     = EXCLUDED.color_acento_texto,
      color_fondo            = EXCLUDED.color_fondo,
      color_superficie       = EXCLUDED.color_superficie,
      color_texto            = EXCLUDED.color_texto,
      updated_at             = EXCLUDED.updated_at;
  EXCEPTION
    WHEN undefined_column THEN
      -- La migración superadmin (plan/estado_cuenta/fecha_vencimiento) no
      -- se ejecutó aún: guardamos únicamente la identidad de marca base.
      INSERT INTO public.configuracion_plataforma (
        id, tutor_id, nombre_marca, subtitulo_marca,
        mensaje_advertencia, mensaje_exito, updated_at
      ) VALUES (
        v_tutor::text, v_tutor,
        'AbiBee Studios · Demo', 'Cuenta Demo · Acceso Pro completo',
        'Lee atentamente las reglas anti-trampa antes de comenzar. Cualquier salida de la pestaña reinicia tu examen en la pregunta 1.',
        'Tus respuestas fueron registradas correctamente. ¡Gracias por probar AbiBee Eval en modo demo!',
        v_now
      )
      ON CONFLICT (id) DO UPDATE SET
        tutor_id            = EXCLUDED.tutor_id,
        nombre_marca        = EXCLUDED.nombre_marca,
        subtitulo_marca     = EXCLUDED.subtitulo_marca,
        mensaje_advertencia = EXCLUDED.mensaje_advertencia,
        mensaje_exito       = EXCLUDED.mensaje_exito,
        updated_at          = EXCLUDED.updated_at;
  END;

  RAISE NOTICE '✔ Seed demo completado para demo@abibee.pe (id: %)', v_tutor;
  RAISE NOTICE '  · 3 carpetas · 3 simulacros (1 finalizado, 1 en vivo, 1 borrador)';
  RAISE NOTICE '  · 33 preguntas con claves · 22 intentos finalizados (Simulacro 1)';
  RAISE NOTICE '  · Prueba el enlace en vivo: /simulacro/demo-evaluacion-rapida';
END;
$seed$;

-- ----------------------------------------------------------------------------
-- Resumen visible en el SQL Editor
-- ----------------------------------------------------------------------------
SELECT
  s.titulo,
  s.slug,
  s.modalidad,
  s.fecha_inicio,
  s.duracion_minutos,
  c.nombre AS carpeta,
  (SELECT count(*) FROM public.preguntas p       WHERE p.simulacro_id = s.id) AS preguntas,
  (SELECT count(*) FROM public.entregas_alumnos e WHERE e.simulacro_id = s.id) AS intentos
FROM public.simulacros s
LEFT JOIN public.carpetas_simulacros c ON c.id = s.carpeta_id
WHERE s.tutor_id = (SELECT id FROM auth.users WHERE email = 'demo@abibee.pe')
ORDER BY s.created_at;
