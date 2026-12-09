import "./env";

const DEV_FALLBACK_JWT = "dev-only-change-me";

/** Comma-separated allowlist for production; unset in dev allows any origin. */
export function resolveCorsOrigins(): string | string[] {
  const raw = process.env.CORS_ORIGINS?.trim();
  if (raw) {
    const origins = raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (origins.length > 0) return origins;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("CORS_ORIGINS must list at least one origin when NODE_ENV=production.");
  }
  return "*";
}

export function isSeedAdminEnabled(): boolean {
  const raw = process.env.SEED_ADMIN?.trim().toLowerCase();
  if (raw === "true") return true;
  if (raw === "false") return false;
  return process.env.NODE_ENV !== "production";
}

export function getJwtSecret(): string {
  const value = process.env.JWT_SECRET?.trim();
  if (value) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET is required when NODE_ENV=production.");
  }
  return DEV_FALLBACK_JWT;
}

/** Fail fast before listening when running in production (ECS, Docker, etc.). */
export function assertProductionConfig(): void {
  if (process.env.NODE_ENV !== "production") return;

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required when NODE_ENV=production.");
  }

  const jwt = process.env.JWT_SECRET?.trim();
  if (!jwt || jwt === DEV_FALLBACK_JWT) {
    throw new Error("JWT_SECRET must be set to a strong value when NODE_ENV=production.");
  }
  if (jwt.length < 16) {
    throw new Error("JWT_SECRET must be at least 16 characters in production.");
  }

  resolveCorsOrigins();
}