"use client";

import { useState } from "react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";

export type TutorAvatarEstado = "advertencia" | "duda" | "exito";

interface TutorAvatarProps {
  estado: TutorAvatarEstado;
  alt?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  srcOverride?: string | null;
  animate?: boolean;
}

const AVATAR_CONFIG: Record<
  TutorAvatarEstado,
  {
    src: string;
    defaultAlt: string;
    ringClass: string;
    animClass: string;
    bgColor: string;
    accentColor: string;
    badgeBg: string;
  }
> = {
  advertencia: {
    src: "/avatar/tutora-advertencia.webp",
    defaultAlt: "Tutora de Aula 20 — Advertencia",
    ringClass: "ring-amber-400 bg-amber-50",
    animClass: "tutora-anim-advertencia",
    bgColor: "#FEF3C7",
    accentColor: "#D97706",
    badgeBg: "#DC2626",
  },
  duda: {
    src: "/avatar/tutora-duda.webp",
    defaultAlt: "Tutora de Aula 20 — Confirmación",
    ringClass: "ring-sky-400 bg-sky-50",
    animClass: "tutora-anim-duda",
    bgColor: "#E0F2FE",
    accentColor: "#0284C7",
    badgeBg: "#0284C7",
  },
  exito: {
    src: "/avatar/tutora-exito.webp",
    defaultAlt: "Tutora de Aula 20 — Éxito",
    ringClass: "ring-emerald-400 bg-emerald-50",
    animClass: "tutora-anim-exito",
    bgColor: "#D1FAE5",
    accentColor: "#059669",
    badgeBg: "#059669",
  },
};

const SIZE_CLASSES: Record<NonNullable<TutorAvatarProps["size"]>, string> = {
  sm: "h-16 w-16",
  md: "h-24 w-24",
  lg: "h-32 w-32",
};

function FallbackAvatarSvg({ estado }: { estado: TutorAvatarEstado }) {
  const { bgColor, accentColor, badgeBg } = AVATAR_CONFIG[estado];

  return (
    <svg
      viewBox="0 0 120 120"
      className="h-full w-full"
      role="img"
      aria-label={AVATAR_CONFIG[estado].defaultAlt}
    >
      <circle cx="60" cy="60" r="58" fill={bgColor} />

      {/* Cabello posterior */}
      <path
        d="M28 54 C28 30, 92 30, 92 54 L94 84 C94 90, 86 94, 80 94 L40 94 C34 94, 26 90, 26 84 Z"
        fill="#312E81"
      />

      {/* Hombros / Blusa institucional */}
      <path
        d="M26 112 C28 91, 43 84, 60 84 C77 84, 92 91, 94 112 Z"
        fill={accentColor}
      />
      <path d="M51 84 L60 96 L69 84 Z" fill="#FFFFFF" />

      {/* Cuello */}
      <rect x="53" y="74" width="14" height="14" rx="6" fill="#FDBA74" />

      {/* Rostro */}
      <circle cx="60" cy="56" r="22" fill="#FED7AA" />

      {/* Flequillo */}
      <path
        d="M38 52 C40 34, 80 34, 82 52 C74 44, 66 43, 60 47 C54 43, 46 44, 38 52 Z"
        fill="#312E81"
      />

      {/* Ojos y cejas */}
      {estado === "advertencia" ? (
        <>
          <path
            d="M47 49 L55 51"
            stroke="#1E1B4B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M73 49 L65 51"
            stroke="#1E1B4B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      ) : estado === "duda" ? (
        <>
          <path
            d="M47 49 Q51 46 55 49"
            fill="none"
            stroke="#1E1B4B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M65 51 L73 50"
            stroke="#1E1B4B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path
            d="M47 49 Q51 47 55 49"
            fill="none"
            stroke="#1E1B4B"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M65 49 Q69 47 73 49"
            fill="none"
            stroke="#1E1B4B"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}

      <circle cx="51" cy="56" r="2.6" fill="#1E1B4B" />
      <circle cx="69" cy="56" r="2.6" fill="#1E1B4B" />
      <circle cx="51.8" cy="55.2" r="0.9" fill="#FFFFFF" />
      <circle cx="69.8" cy="55.2" r="0.9" fill="#FFFFFF" />

      {/* Mejillas */}
      <circle cx="45" cy="62" r="3" fill="#FCA5A5" opacity="0.55" />
      <circle cx="75" cy="62" r="3" fill="#FCA5A5" opacity="0.55" />

      {/* Expresión de boca */}
      {estado === "advertencia" ? (
        <ellipse cx="60" cy="67" rx="4" ry="3" fill="#9A3412" />
      ) : estado === "duda" ? (
        <path
          d="M55 67 Q60 65 65 68"
          fill="none"
          stroke="#9A3412"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M52 65 Q60 73 68 65"
          fill="none"
          stroke="#9A3412"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}

      {/* Insignia de estado */}
      <circle
        cx="94"
        cy="28"
        r="14"
        fill={badgeBg}
        stroke="#FFFFFF"
        strokeWidth="3"
      />
      {estado === "advertencia" ? (
        <>
          <rect x="92.5" y="20" width="3" height="9" rx="1.5" fill="#FFFFFF" />
          <circle cx="94" cy="33.5" r="1.8" fill="#FFFFFF" />
        </>
      ) : estado === "duda" ? (
        <text
          x="94"
          y="33.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="16"
          fontWeight="bold"
          fontFamily="sans-serif"
        >
          ?
        </text>
      ) : (
        <path
          d="M87.5 28 L92 32.5 L100.5 23.5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function TutorAvatar({
  estado,
  alt,
  size = "md",
  className = "",
  srcOverride,
  animate = true,
}: TutorAvatarProps) {
  const { config } = usePlatformConfig();
  const [failedSources, setFailedSources] = useState<Record<string, boolean>>(
    {}
  );

  const staticConfig = AVATAR_CONFIG[estado];
  const configuredUrl =
    estado === "advertencia"
      ? config.avatar_advertencia_url
      : estado === "duda"
        ? config.avatar_duda_url
        : config.avatar_exito_url;

  const resolvedSrc =
    srcOverride !== undefined
      ? srcOverride || staticConfig.src
      : configuredUrl || staticConfig.src;

  const hasFailed = Boolean(failedSources[resolvedSrc]);
  const motionClass = animate ? staticConfig.animClass : "";

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-4 ${staticConfig.ringClass} ${SIZE_CLASSES[size]} ${className}`}
    >
      <div className={`h-full w-full ${motionClass}`}>
        {hasFailed ? (
          <FallbackAvatarSvg estado={estado} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolvedSrc}
            alt={alt ?? staticConfig.defaultAlt}
            className="h-full w-full object-cover object-top"
            onError={() => {
              setFailedSources((prev) => ({ ...prev, [resolvedSrc]: true }));
            }}
          />
        )}
      </div>
    </div>
  );
}
