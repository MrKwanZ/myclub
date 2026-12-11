import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  assertProductionConfig,
  getJwtSecret,
  isSeedAdminEnabled,
  resolveCorsOrigins,
} from "./config";

const ENV_KEYS = ["NODE_ENV", "JWT_SECRET", "CORS_ORIGINS", "DATABASE_URL", "SEED_ADMIN"] as const;

function snapshotEnv(): Record<string, string | undefined> {
  return Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
}

function restoreEnv(snapshot: Record<string, string | undefined>) {
  for (const key of ENV_KEYS) {
    const value = snapshot[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

describe("config", () => {
  afterEach(() => {
    // restored per test via local snapshot
  });

  it("resolveCorsOrigins allows * in non-production when unset", () => {
    const snap = snapshotEnv();
    try {
      delete process.env.CORS_ORIGINS;
      process.env.NODE_ENV = "development";
      assert.equal(resolveCorsOrigins(), "*");
    } finally {
      restoreEnv(snap);
    }
  });

  it("resolveCorsOrigins parses comma-separated list", () => {
    const snap = snapshotEnv();
    try {
      process.env.NODE_ENV = "production";
      process.env.CORS_ORIGINS = "https://app.example.com, https://www.example.com";
      assert.deepEqual(resolveCorsOrigins(), [
        "https://app.example.com",
        "https://www.example.com",
      ]);
    } finally {
      restoreEnv(snap);
    }
  });

  it("resolveCorsOrigins merges local Expo web origins in non-production", () => {
    const snap = snapshotEnv();
    try {
      process.env.NODE_ENV = "development";
      process.env.CORS_ORIGINS = "http://localhost:3000";
      const origins = resolveCorsOrigins();
      assert.ok(Array.isArray(origins));
      assert.ok(origins.includes("http://localhost:3000"));
      assert.ok(origins.includes("http://localhost:8081"));
    } finally {
      restoreEnv(snap);
    }
  });

  it("resolveCorsOrigins requires origins in production", () => {
    const snap = snapshotEnv();
    try {
      process.env.NODE_ENV = "production";
      delete process.env.CORS_ORIGINS;
      assert.throws(() => resolveCorsOrigins(), /CORS_ORIGINS/);
    } finally {
      restoreEnv(snap);
    }
  });

  it("getJwtSecret uses dev fallback only outside production", () => {
    const snap = snapshotEnv();
    try {
      delete process.env.JWT_SECRET;
      process.env.NODE_ENV = "development";
      assert.equal(getJwtSecret(), "dev-only-change-me");
      process.env.NODE_ENV = "production";
      assert.throws(() => getJwtSecret(), /JWT_SECRET/);
    } finally {
      restoreEnv(snap);
    }
  });

  it("isSeedAdminEnabled respects SEED_ADMIN and defaults off in production only", () => {
    const snap = snapshotEnv();
    try {
      delete process.env.SEED_ADMIN;
      process.env.NODE_ENV = "development";
      assert.equal(isSeedAdminEnabled(), true);
      process.env.NODE_ENV = "production";
      assert.equal(isSeedAdminEnabled(), false);
      process.env.SEED_ADMIN = "true";
      assert.equal(isSeedAdminEnabled(), true);
      process.env.SEED_ADMIN = "false";
      assert.equal(isSeedAdminEnabled(), false);
    } finally {
      restoreEnv(snap);
    }
  });

  it("assertProductionConfig validates required production variables", () => {
    const snap = snapshotEnv();
    try {
      process.env.NODE_ENV = "production";
      process.env.DATABASE_URL = "postgresql://x";
      process.env.JWT_SECRET = "a".repeat(32);
      process.env.CORS_ORIGINS = "https://app.example.com";
      assert.doesNotThrow(() => assertProductionConfig());
      process.env.JWT_SECRET = "short";
      assert.throws(() => assertProductionConfig(), /16 characters/);
    } finally {
      restoreEnv(snap);
    }
  });
});