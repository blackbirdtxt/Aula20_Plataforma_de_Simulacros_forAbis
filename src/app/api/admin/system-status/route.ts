import { createClient } from "@/lib/supabase/server";

const CHECK_TIMEOUT_MS = 4000;

type ServiceStatus = "operational" | "degraded" | "down";

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

type StatusCheck = {
  status: ServiceStatus;
  latencyMs: number | null;
  message: string;
};

type ExternalCheck = StatusCheck & { url: string };

const BUCKET_NAME = "preguntas-img";

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.name === "AbortError"
      ? "Tiempo de espera agotado (4 s)."
      : error.message;
  }
  return "Error desconocido.";
}

function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Tiempo de espera agotado (4 s)."));
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function classifyLatency(latencyMs: number): ServiceStatus {
  return latencyMs <= 1200 ? "operational" : "degraded";
}

async function checkDatabase(supabase: ServerSupabase): Promise<StatusCheck> {
  const startedAt = performance.now();
  try {
    const { error } = await withTimeout(
      supabase.from("simulacros").select("id").limit(1),
      CHECK_TIMEOUT_MS
    );
    const latencyMs = Math.round(performance.now() - startedAt);
    if (error) {
      return { status: "down", latencyMs, message: error.message };
    }
    return {
      status: classifyLatency(latencyMs),
      latencyMs,
      message:
        latencyMs <= 1200
          ? "Consultas respondiendo con normalidad."
          : "Consultas más lentas de lo habitual.",
    };
  } catch (error) {
    return {
      status: "down",
      latencyMs: Math.round(performance.now() - startedAt),
      message: getErrorMessage(error),
    };
  }
}

async function checkStorage(supabase: ServerSupabase): Promise<StatusCheck> {
  const startedAt = performance.now();
  try {
    const { error } = await withTimeout(
      supabase.storage.from(BUCKET_NAME).list("", { limit: 1 }),
      CHECK_TIMEOUT_MS
    );
    const latencyMs = Math.round(performance.now() - startedAt);
    if (error) {
      return { status: "down", latencyMs, message: error.message };
    }
    return {
      status: classifyLatency(latencyMs),
      latencyMs,
      message: `Bucket "${BUCKET_NAME}" accesible.`,
    };
  } catch (error) {
    return {
      status: "down",
      latencyMs: Math.round(performance.now() - startedAt),
      message: getErrorMessage(error),
    };
  }
}

async function checkExternalStatus(
  name: string,
  url: string
): Promise<ExternalCheck> {
  const startedAt = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const latencyMs = Math.round(performance.now() - startedAt);

    if (!response.ok) {
      return {
        status: "down",
        latencyMs,
        message: `HTTP ${response.status} al consultar ${name}.`,
        url,
      };
    }

    const payload = (await response.json()) as {
      status?: { indicator?: string; description?: string };
    };
    const indicator = payload.status?.indicator ?? "";
    const description =
      payload.status?.description ?? "Sin descripción del proveedor.";

    let status: ServiceStatus = "operational";
    if (indicator === "minor") {
      status = "degraded";
    } else if (indicator === "major" || indicator === "critical") {
      status = "down";
    } else if (indicator && indicator !== "none") {
      status = "degraded";
    }

    return { status, latencyMs, message: description, url };
  } catch (error) {
    return {
      status: "down",
      latencyMs: Math.round(performance.now() - startedAt),
      message: getErrorMessage(error),
      url,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    const superadminEmail =
      process.env.NEXT_PUBLIC_SUPERADMIN_EMAIL?.trim().toLowerCase() ?? "";

    if (
      authError ||
      !user?.email ||
      !superadminEmail ||
      user.email.toLowerCase() !== superadminEmail
    ) {
      return Response.json(
        { error: "No autorizado para consultar el estado del sistema." },
        { status: 401 }
      );
    }

    const [database, storage, github, vercel, supabaseStatus] = await Promise.all(
      [
        checkDatabase(supabase),
        checkStorage(supabase),
        checkExternalStatus(
          "GitHub",
          "https://www.githubstatus.com/api/v2/status.json"
        ),
        checkExternalStatus(
          "Vercel",
          "https://www.vercel-status.com/api/v2/status.json"
        ),
        checkExternalStatus(
          "Supabase",
          "https://status.supabase.com/api/v2/status.json"
        ),
      ]
    );

    const commitSha = process.env.VERCEL_GIT_COMMIT_SHA ?? null;
    const deployment = {
      env: process.env.VERCEL_ENV ?? null,
      region: process.env.VERCEL_REGION ?? null,
      commitSha,
      commitShort: commitSha ? commitSha.slice(0, 7) : null,
      commitMessage: process.env.VERCEL_GIT_COMMIT_MESSAGE ?? null,
      url: process.env.VERCEL_URL ?? null,
    };

    return Response.json({
      checkedAt: new Date().toISOString(),
      database,
      storage: { ...storage, bucket: BUCKET_NAME },
      external: { github, vercel, supabase: supabaseStatus },
      deployment,
    });
  } catch (error) {
    return Response.json(
      {
        error: `No se pudo construir el estado del sistema: ${getErrorMessage(
          error
        )}`,
      },
      { status: 500 }
    );
  }
}
