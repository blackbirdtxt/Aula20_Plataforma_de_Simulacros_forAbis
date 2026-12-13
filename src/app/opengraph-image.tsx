import { ImageResponse } from "next/og";

export const alt =
  "AbiBee Studios · AbiBee Eval — Simulacros inteligentes, importación PDF con IA y actas en tiempo real";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

const AMBER = "#F59E0B";
const AMBER_DARK = "#D97706";
const VIOLET_INK = "#4C1D95";
const SLATE_MUTED = "#94A3B8";

/**
 * Isotipo geométrico de abeja construido solo con divs (100% compatible
 * con satori): alas translúcidas + cuerpo redondeado ámbar + franjas violeta.
 */
function BeeIsotype({ scale = 1 }: { scale?: number }) {
  const bodyW = 96 * scale;
  const bodyH = 140 * scale;
  return (
    <div
      style={{
        position: "relative",
        width: bodyW,
        height: bodyH,
        display: "flex",
      }}
    >
      {/* Alas geométricas translúcidas */}
      <div
        style={{
          position: "absolute",
          top: 6 * scale,
          left: -26 * scale,
          width: 52 * scale,
          height: 26 * scale,
          borderRadius: 9999,
          backgroundColor: "rgba(255, 255, 255, 0.30)",
          border: `${2 * scale}px solid rgba(139, 92, 246, 0.55)`,
          transform: "rotate(-26deg)",
          display: "flex",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 6 * scale,
          right: -26 * scale,
          width: 52 * scale,
          height: 26 * scale,
          borderRadius: 9999,
          backgroundColor: "rgba(255, 255, 255, 0.30)",
          border: `${2 * scale}px solid rgba(139, 92, 246, 0.55)`,
          transform: "rotate(26deg)",
          display: "flex",
        }}
      />
      {/* Cuerpo aerodinámico ámbar-dorado con franjas violeta */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: bodyW,
          height: bodyH,
          borderRadius: 48 * scale,
          background: `linear-gradient(180deg, ${AMBER} 0%, ${AMBER_DARK} 100%)`,
          overflow: "hidden",
          display: "flex",
          boxShadow: `0 ${16 * scale}px ${48 * scale}px rgba(245, 158, 11, 0.35)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 46 * scale,
            left: -8,
            width: bodyW + 16,
            height: 14 * scale,
            backgroundColor: VIOLET_INK,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 74 * scale,
            left: -8,
            width: bodyW + 16,
            height: 14 * scale,
            backgroundColor: VIOLET_INK,
            display: "flex",
          }}
        />
        {/* Brillo superior */}
        <div
          style={{
            position: "absolute",
            top: 8 * scale,
            left: 14 * scale,
            width: bodyW - 28 * scale,
            height: 18 * scale,
            borderRadius: 9999,
            backgroundColor: "rgba(255, 255, 255, 0.42)",
            display: "flex",
          }}
        />
      </div>
    </div>
  );
}

function FeatureChip({ label }: { label: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "12px 24px",
        borderRadius: 9999,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        border: "1px solid rgba(148, 163, 184, 0.25)",
      }}
    >
      <div
        style={{
          width: 10,
          height: 10,
          borderRadius: 9999,
          backgroundColor: AMBER,
          display: "flex",
        }}
      />
      <span
        style={{
          fontSize: 22,
          fontWeight: 600,
          color: "#E2E8F0",
        }}
      >
        {label}
      </span>
    </div>
  );
}

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          backgroundColor: "#0F172A",
          position: "relative",
        }}
      >
        {/* Acentos decorativos */}
        <div
          style={{
            position: "absolute",
            top: -160,
            right: -140,
            width: 460,
            height: 460,
            borderRadius: 9999,
            backgroundColor: "rgba(245, 158, 11, 0.10)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -200,
            left: -160,
            width: 520,
            height: 520,
            borderRadius: 9999,
            backgroundColor: "rgba(139, 92, 246, 0.10)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 96,
            right: 210,
            width: 16,
            height: 16,
            borderRadius: 9999,
            backgroundColor: "rgba(245, 158, 11, 0.6)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 190,
            right: 120,
            width: 10,
            height: 10,
            borderRadius: 9999,
            backgroundColor: "rgba(245, 158, 11, 0.35)",
            display: "flex",
          }}
        />

        {/* Encabezado: marca + chip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
          }}
        >
          <BeeIsotype scale={0.42} />
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span
              style={{
                fontSize: 30,
                fontWeight: 700,
                color: "#F8FAFC",
                letterSpacing: -0.5,
              }}
            >
              AbiBee Studios
            </span>
            <span
              style={{
                fontSize: 18,
                fontWeight: 500,
                color: SLATE_MUTED,
              }}
            >
              Plataforma de simulacros para docentes
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginLeft: "auto",
              padding: "10px 22px",
              borderRadius: 9999,
              backgroundColor: "rgba(245, 158, 11, 0.14)",
              border: "1px solid rgba(245, 158, 11, 0.45)",
            }}
          >
            <span
              style={{
                fontSize: 18,
                fontWeight: 800,
                color: AMBER,
                letterSpacing: 2,
              }}
            >
              PLAN PRO
            </span>
          </div>
        </div>

        {/* Título + subtítulo */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 56,
                height: 6,
                borderRadius: 9999,
                background: `linear-gradient(90deg, ${AMBER}, rgba(245, 158, 11, 0))`,
                display: "flex",
              }}
            />
            <span
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: AMBER,
                letterSpacing: 4,
              }}
            >
              EVALUACIÓN VIRTUAL INTELIGENTE
            </span>
          </div>
          <div
            style={{
              fontSize: 72,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: -2,
              color: "#F8FAFC",
              display: "flex",
            }}
          >
            AbiBee Studios · AbiBee Eval
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 500,
              lineHeight: 1.35,
              color: SLATE_MUTED,
              display: "flex",
            }}
          >
            Simulacros inteligentes, importación PDF con IA y actas en tiempo
            real
          </div>
        </div>

        {/* Chips de características */}
        <div
          style={{
            display: "flex",
            gap: 16,
          }}
        >
          <FeatureChip label="Importación PDF con IA" />
          <FeatureChip label="Actas y ranking en vivo" />
          <FeatureChip label="Cero corrección manual" />
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
