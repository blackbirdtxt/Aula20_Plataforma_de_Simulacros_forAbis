import { useId } from "react";

/**
 * Ruta opcional a un logotipo personalizado (ej. "/abibee-logo.png").
 * Si se define, BeeMark renderiza la imagen en lugar del SVG vectorial.
 * Déjalo vacío ("") para usar el isotipo vectorial estándar del sistema.
 */
export const BEE_MARK_LOGO_OVERRIDE = "";

interface BeeMarkProps {
  className?: string;
  animatedWings?: boolean;
  title?: string;
  /** Imagen personalizada puntual para esta instancia (prioridad máxima). */
  customSrc?: string;
}

/**
 * Isotipo vectorial minimalista de la abejita AbiBee.
 * Estilo SaaS (Linear/Notion): cuerpo aerodinámico en degradado ámbar-dorado,
 * franjas limpias violeta oscuro y alas geométricas translúcidas.
 * Solo anima `transform` + `opacity` (GPU) para mantener 120 FPS.
 */
export function BeeMark({
  className = "",
  animatedWings = false,
  title = "AbiBee",
  customSrc,
}: BeeMarkProps) {
  const resolvedSrc = customSrc || BEE_MARK_LOGO_OVERRIDE;

  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const bodyGradId = `bee-body-grad-${uid}`;
  const wingGradId = `bee-wing-grad-${uid}`;
  const shineGradId = `bee-shine-grad-${uid}`;
  const bodyClipId = `bee-body-clip-${uid}`;

  if (resolvedSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={resolvedSrc}
        alt={title}
        className={className}
        draggable={false}
      />
    );
  }

  const wingClass = animatedWings ? "bee-wing" : "";
  const wingRightClass = animatedWings ? "bee-wing bee-wing-right" : "";

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label={title}
      focusable="false"
    >
      <defs>
        <linearGradient id={bodyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={wingGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#C4B5FD" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={shineGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={bodyClipId}>
          <rect x="17" y="14" width="30" height="40" rx="15" ry="15" />
        </clipPath>
      </defs>

      {/* Alas geométricas translúcidas (detrás del cuerpo) */}
      <g transform="rotate(-24 21 24)">
        <ellipse
          className={wingClass}
          cx="21"
          cy="24"
          rx="12.5"
          ry="7.2"
          fill={`url(#${wingGradId})`}
          stroke="#8B5CF6"
          strokeOpacity="0.4"
          strokeWidth="1.2"
        />
        <ellipse cx="18.4" cy="22" rx="4.6" ry="2.1" fill="#FFFFFF" fillOpacity="0.5" />
      </g>
      <g transform="rotate(24 43 24)">
        <ellipse
          className={wingRightClass || wingClass}
          cx="43"
          cy="24"
          rx="12.5"
          ry="7.2"
          fill={`url(#${wingGradId})`}
          stroke="#8B5CF6"
          strokeOpacity="0.4"
          strokeWidth="1.2"
        />
        <ellipse cx="45.6" cy="22" rx="4.6" ry="2.1" fill="#FFFFFF" fillOpacity="0.5" />
      </g>

      {/* Antenas mínimas simétricas */}
      <path
        d="M28 11 C26.5 7.5, 24 6.4, 21.6 6.8"
        fill="none"
        stroke="#4C1D95"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M36 11 C37.5 7.5, 40 6.4, 42.4 6.8"
        fill="none"
        stroke="#4C1D95"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="21.2" cy="6.9" r="1.9" fill="#6D28D9" />
      <circle cx="42.8" cy="6.9" r="1.9" fill="#6D28D9" />

      {/* Cuerpo aerodinámico en degradado ámbar-dorado */}
      <rect
        x="17"
        y="14"
        width="30"
        height="40"
        rx="15"
        ry="15"
        fill={`url(#${bodyGradId})`}
      />

      {/* Brillo sutil superior */}
      <g clipPath={`url(#${bodyClipId})`}>
        <ellipse cx="26" cy="19.5" rx="10" ry="5.5" fill={`url(#${shineGradId})`} />
      </g>

      {/* Franjas limpias violeta oscuro */}
      <g clipPath={`url(#${bodyClipId})`}>
        <rect x="14" y="27.5" width="36" height="6" fill="#4C1D95" />
        <rect x="14" y="38.5" width="36" height="6" fill="#4C1D95" />
      </g>

      {/* Aguijón geométrico */}
      <path d="M32 53 L28.6 60.4 L35.4 60.4 Z" fill="#4C1D95" />
    </svg>
  );
}
