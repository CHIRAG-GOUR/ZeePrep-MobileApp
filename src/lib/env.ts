// ─── Environment Validation ───────────────────────────────────────────
// This module validates all required environment variables at build time
// and startup. It prevents silent failures from missing Firebase keys
// or API credentials — a common deployment issue on Hostinger.
//
// Import this at the top of firebase.ts and any AI service module.

type EnvVar = {
  key: string;
  required: boolean;
  prefix?: "NEXT_PUBLIC_" | "";
};

const REQUIRED_ENV_VARS: EnvVar[] = [
  { key: "NEXT_PUBLIC_FIREBASE_API_KEY", required: true },
  { key: "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", required: true },
  { key: "NEXT_PUBLIC_FIREBASE_PROJECT_ID", required: true },
  { key: "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", required: true },
  { key: "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", required: true },
  { key: "NEXT_PUBLIC_FIREBASE_APP_ID", required: true },
  { key: "GEMINI_API_KEY", required: false }, // Server-side only, not needed for initial setup
];

export interface EnvValidationResult {
  isValid: boolean;
  missing: string[];
  warnings: string[];
}

/**
 * Validates that all required environment variables are set.
 * Call this during app initialization to fail fast.
 */
export function validateEnv(): EnvValidationResult {
  const missing: string[] = [];
  const warnings: string[] = [];

  for (const envVar of REQUIRED_ENV_VARS) {
    const value = process.env[envVar.key];
    if (!value || value.trim() === "") {
      if (envVar.required) {
        missing.push(envVar.key);
      } else {
        warnings.push(`Optional env var ${envVar.key} is not set`);
      }
    }
  }

  return {
    isValid: missing.length === 0,
    missing,
    warnings,
  };
}

/**
 * Returns a validated environment variable or throws a descriptive error.
 * Use this instead of raw process.env access for required server-side vars.
 */
export function getRequiredEnv(key: string): string {
  const value = process.env[key];
  if (!value || value.trim() === "") {
    throw new Error(
      `[ZeePrep] Missing required environment variable: ${key}. ` +
        `Please add it to your .env.local file or Hostinger environment settings.`
    );
  }
  return value;
}

/**
 * Safe accessor for optional env vars with a default fallback.
 */
export function getOptionalEnv(key: string, defaultValue: string = ""): string {
  return process.env[key] || defaultValue;
}
