export type ClaveAlternativa = "A" | "B" | "C" | "D" | "E";

export type PuntajesActitudinales = Record<ClaveAlternativa, number>;

export type PesosUnacMultiBloque = {
  b1: number;
  b2: number;
  b3: number;
};

export type AlternativasPregunta = {
  A: string;
  B: string;
  C: string;
  D: string;
  E: string;
  _curso?: string;
  _actitudinal?: boolean;
  _puntajes?: PuntajesActitudinales;
  _pesos_unac?: PesosUnacMultiBloque;
  _puntos_favor?: number;
  _puntos_contra?: number;
  _puntos_blanco?: number;
};

export type RespuestasAlumno = Record<string, ClaveAlternativa | null>;

export type DetalleCursoEntrega = {
  curso: string;
  buenas: number;
  malas: number;
  blancos: number;
  puntaje: number;
  aporte_b1?: number;
  aporte_b2?: number;
  aporte_b3?: number;
};

export type DetalleBloqueEntrega = {
  bloque_id: string;
  nombre: string;
  orden: number;
  buenas: number;
  malas: number;
  blancos: number;
  puntaje: number;
  puntaje_b1?: number;
  puntaje_b2?: number;
  puntaje_b3?: number;
  cursos?: DetalleCursoEntrega[];
};

export type CarpetaSimulacro = {
  id: string;
  tutor_id: string;
  nombre: string;
  color: string;
  created_at?: string;
};

export type CarpetaSimulacroInsert = {
  id?: string;
  tutor_id: string;
  nombre: string;
  color?: string;
  created_at?: string;
};

export type CarpetaSimulacroUpdate = Partial<CarpetaSimulacroInsert>;

export type ModalidadSimulacro = "presencial" | "virtual";

export type Simulacro = {
  id: string;
  titulo: string;
  slug: string;
  area: string | null;
  fecha_inicio: string;
  duracion_minutos: number;
  modalidad?: ModalidadSimulacro | null;
  restringir_padron: boolean;
  mostrar_resultados_alumno: boolean;
  tutor_id?: string | null;
  carpeta_id?: string | null;
  salon?: string | null;
  created_at: string;
};

export type SimulacroInsert = {
  id?: string;
  titulo: string;
  slug: string;
  area?: string | null;
  fecha_inicio: string;
  duracion_minutos?: number;
  modalidad?: ModalidadSimulacro | null;
  restringir_padron?: boolean;
  mostrar_resultados_alumno?: boolean;
  tutor_id?: string | null;
  carpeta_id?: string | null;
  salon?: string | null;
  created_at?: string;
};

export type SimulacroUpdate = Partial<SimulacroInsert>;

export type Bloque = {
  id: string;
  simulacro_id: string;
  nombre: string;
  orden: number;
  puntos_favor: number;
  puntos_contra: number;
  puntos_blanco: number;
};

export type BloqueInsert = {
  id?: string;
  simulacro_id: string;
  nombre: string;
  orden: number;
  puntos_favor?: number;
  puntos_contra?: number;
  puntos_blanco?: number;
};

export type BloqueUpdate = Partial<BloqueInsert>;

export type Pregunta = {
  id: string;
  simulacro_id: string;
  bloque_id: string;
  numero_pregunta: number;
  origen_proceso: string | null;
  enunciado: string;
  imagen_url: string | null;
  alternativas: AlternativasPregunta;
  clave_correcta: ClaveAlternativa;
};

export type PreguntaInsert = {
  id?: string;
  simulacro_id: string;
  bloque_id: string;
  numero_pregunta: number;
  origen_proceso?: string | null;
  enunciado: string;
  imagen_url?: string | null;
  alternativas: AlternativasPregunta;
  clave_correcta: ClaveAlternativa;
};

export type PreguntaUpdate = Partial<PreguntaInsert>;

export type PadronHabilitado = {
  id: string;
  simulacro_id: string;
  dni_codigo: string;
  nombre_completo: string | null;
  aula_turno: string | null;
};

export type PadronHabilitadoInsert = {
  id?: string;
  simulacro_id: string;
  dni_codigo: string;
  nombre_completo?: string | null;
  aula_turno?: string | null;
};

export type PadronHabilitadoUpdate = Partial<PadronHabilitadoInsert>;

export type EntregaAlumno = {
  id: string;
  simulacro_id: string;
  dni_codigo: string;
  nombre_completo: string;
  aula_turno: string;
  respuestas: RespuestasAlumno;
  detalle_bloques: DetalleBloqueEntrega[];
  puntaje_total: number;
  total_buenas: number;
  total_malas: number;
  total_blancos: number;
  reinicios_antitrampa: number;
  ingreso_tardio?: boolean | null;
  minutos_retraso?: number | null;
  enviado_at: string;
};

export type EntregaAlumnoInsert = {
  id?: string;
  simulacro_id: string;
  dni_codigo: string;
  nombre_completo: string;
  aula_turno: string;
  respuestas: RespuestasAlumno;
  detalle_bloques?: DetalleBloqueEntrega[];
  puntaje_total?: number;
  total_buenas?: number;
  total_malas?: number;
  total_blancos?: number;
  reinicios_antitrampa?: number;
  ingreso_tardio?: boolean | null;
  minutos_retraso?: number | null;
  enviado_at?: string;
};

export type EntregaAlumnoUpdate = Partial<EntregaAlumnoInsert>;

export type PlanTutor = "basico" | "pro";

export type EstadoCuentaTutor = "activo" | "suspendido";

export type CategoriaFeedback = "Error / Bug" | "Sugerencia" | "Consulta";

export type EstadoFeedback = "Pendiente" | "En revisión" | "Implementado";

export type ConfiguracionPlataforma = {
  id: string;
  nombre_marca: string;
  subtitulo_marca: string;
  mensaje_advertencia: string;
  mensaje_exito: string;
  tutor_id: string | null;
  email_tutor?: string | null;
  plan: PlanTutor;
  estado_cuenta: EstadoCuentaTutor;
  fecha_vencimiento: string | null;
  color_primario: string;
  color_primario_hover: string;
  color_acento_suave: string;
  color_acento_texto: string;
  color_fondo: string;
  color_superficie: string;
  color_texto: string;
  avatar_advertencia_url: string | null;
  avatar_duda_url: string | null;
  avatar_exito_url: string | null;
  updated_at: string;
};

export type ConfiguracionPlataformaInsert = {
  id?: string;
  nombre_marca?: string;
  subtitulo_marca?: string;
  mensaje_advertencia?: string;
  mensaje_exito?: string;
  tutor_id?: string | null;
  email_tutor?: string | null;
  plan?: PlanTutor;
  estado_cuenta?: EstadoCuentaTutor;
  fecha_vencimiento?: string | null;
  color_primario?: string;
  color_primario_hover?: string;
  color_acento_suave?: string;
  color_acento_texto?: string;
  color_fondo?: string;
  color_superficie?: string;
  color_texto?: string;
  avatar_advertencia_url?: string | null;
  avatar_duda_url?: string | null;
  avatar_exito_url?: string | null;
  updated_at?: string;
};

export type ConfiguracionPlataformaUpdate = Partial<ConfiguracionPlataformaInsert>;

export type FeedbackTutor = {
  id: string;
  tutor_id: string | null;
  email_tutor: string | null;
  nombre_marca: string | null;
  categoria: CategoriaFeedback;
  mensaje: string;
  estado: EstadoFeedback;
  respuesta_admin: string | null;
  created_at: string;
};

export type FeedbackTutorInsert = {
  id?: string;
  tutor_id?: string | null;
  email_tutor?: string | null;
  nombre_marca?: string | null;
  categoria: CategoriaFeedback;
  mensaje: string;
  estado?: EstadoFeedback;
  respuesta_admin?: string | null;
  created_at?: string;
};

export type FeedbackTutorUpdate = Partial<FeedbackTutorInsert>;

export type AvisoGlobal = {
  id: string;
  titulo: string;
  mensaje: string;
  activo: boolean;
  created_at: string;
};

export type AvisoGlobalInsert = {
  id?: string;
  titulo: string;
  mensaje: string;
  activo?: boolean;
  created_at?: string;
};

export type AvisoGlobalUpdate = Partial<AvisoGlobalInsert>;

export type Database = {
  public: {
    Tables: {
      carpetas_simulacros: {
        Row: CarpetaSimulacro;
        Insert: CarpetaSimulacroInsert;
        Update: CarpetaSimulacroUpdate;
        Relationships: [];
      };
      simulacros: {
        Row: Simulacro;
        Insert: SimulacroInsert;
        Update: SimulacroUpdate;
        Relationships: [];
      };
      bloques: {
        Row: Bloque;
        Insert: BloqueInsert;
        Update: BloqueUpdate;
        Relationships: [
          {
            foreignKeyName: "bloques_simulacro_id_fkey";
            columns: ["simulacro_id"];
            isOneToOne: false;
            referencedRelation: "simulacros";
            referencedColumns: ["id"];
          },
        ];
      };
      preguntas: {
        Row: Pregunta;
        Insert: PreguntaInsert;
        Update: PreguntaUpdate;
        Relationships: [
          {
            foreignKeyName: "preguntas_simulacro_id_fkey";
            columns: ["simulacro_id"];
            isOneToOne: false;
            referencedRelation: "simulacros";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "preguntas_bloque_id_fkey";
            columns: ["bloque_id"];
            isOneToOne: false;
            referencedRelation: "bloques";
            referencedColumns: ["id"];
          },
        ];
      };
      padron_habilitados: {
        Row: PadronHabilitado;
        Insert: PadronHabilitadoInsert;
        Update: PadronHabilitadoUpdate;
        Relationships: [
          {
            foreignKeyName: "padron_habilitados_simulacro_id_fkey";
            columns: ["simulacro_id"];
            isOneToOne: false;
            referencedRelation: "simulacros";
            referencedColumns: ["id"];
          },
        ];
      };
      entregas_alumnos: {
        Row: EntregaAlumno;
        Insert: EntregaAlumnoInsert;
        Update: EntregaAlumnoUpdate;
        Relationships: [
          {
            foreignKeyName: "entregas_alumnos_simulacro_id_fkey";
            columns: ["simulacro_id"];
            isOneToOne: false;
            referencedRelation: "simulacros";
            referencedColumns: ["id"];
          },
        ];
      };
      configuracion_plataforma: {
        Row: ConfiguracionPlataforma;
        Insert: ConfiguracionPlataformaInsert;
        Update: ConfiguracionPlataformaUpdate;
        Relationships: [];
      };
      feedback_tutores: {
        Row: FeedbackTutor;
        Insert: FeedbackTutorInsert;
        Update: FeedbackTutorUpdate;
        Relationships: [];
      };
      avisos_globales: {
        Row: AvisoGlobal;
        Insert: AvisoGlobalInsert;
        Update: AvisoGlobalUpdate;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
