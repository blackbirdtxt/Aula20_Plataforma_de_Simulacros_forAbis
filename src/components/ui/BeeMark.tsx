import { useId } from "react";

interface BeeMarkProps {
  className?: string;
  animatedWings?: boolean;
  title?: string;
}

/**
 * Isotipo vectorial de la abejita AbiBee (ámbar/dorado + violeta).
 * SVG liviano, sin gradientes externos ni imágenes: ideal para 60–80 FPS.
 */
export function BeeMark({
  className = "",
  animatedWings = false,
  title = "AbiBee",
}: BeeMarkProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const bodyClipId = `bee-body-clip-${uid}`;
  const wingLeftClass = animatedWings ? "bee-wing bee-wing-left" : "";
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
        <clipPath id={bodyClipId}>
          <ellipse cx="32" cy="37" rx="15" ry="18" />
        </clipPath>
      </defs>

      {/* Antenas */}
      <path
        d="M27 12 C24 7, 21 7, 19 9"
        fill="none"
        stroke="#6D28D9"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M37 12 C40 7, 43 7, 45 9"
        fill="none"
        stroke="#6D28D9"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="18.4" cy="9.2" r="2" fill="#7C3AED" />
      <circle cx="45.6" cy="9.2" r="2" fill="#7C3AED" />

      {/* Alas (detrás del cuerpo) */}
      <g transform="rotate(-26 20 25)">
        <ellipse
          className={wingLeftClass}
          cx="20"
          cy="25"
          rx="13"
          ry="8"
          fill="#C4B5FD"
          fillOpacity="0.9"
          stroke="#8B5CF6"
          strokeOpacity="0.55"
          strokeWidth="1.4"
        />
      </g>
      <g transform="rotate(26 44 25)">
        <ellipse
          className={wingRightClass}
          cx="44"
          cy="25"
          rx="13"
          ry="8"
          fill="#C4B5FD"
          fillOpacity="0.9"
          stroke="#8B5CF6"
          strokeOpacity="0.55"
          strokeWidth="1.4"
        />
      </g>

      {/* Cuerpo */}
      <ellipse
        cx="32"
        cy="37"
        rx="15"
        ry="18"
        fill="#F5A623"
        stroke="#B45309"
        strokeWidth="1.6"
      />

      {/* Franjas violetas */}
      <g clipPath={`url(#${bodyClipId})`}>
        <rect x="14" y="31" width="36" height="5.4" fill="#6D28D9" />
        <rect x="14" y="41" width="36" height="5.4" fill="#6D28D9" />
      </g>

      {/* Aguijón */}
      <path d="M32 53 L28.8 61 L35.2 61 Z" fill="#6D28D9" />

      {/* Cabeza */}
      <circle
        cx="32"
        cy="19"
        r="11"
        fill="#FCD34D"
        stroke="#B45309"
        strokeWidth="1.6"
      />

      {/* Ojos */}
      <circle cx="27.8" cy="18.4" r="2.5" fill="#1E1B4B" />
      <circle cx="36.2" cy="18.4" r="2.5" fill="#1E1B4B" />
      <circle cx="28.6" cy="17.6" r="0.9" fill="#FFFFFF" />
      <circle cx="37" cy="17.6" r="0.9" fill="#FFFFFF" />

      {/* Sonrisa */}
      <path
        d="M27.5 24.6 Q32 28 36.5 24.6"
        fill="none"
        stroke="#1E1B4B"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
