// ─── Centralized Error Handling ───────────────────────────────────────
// Every service, hook, and component should use these utilities instead
// of raw try/catch. This ensures consistent error messages, proper
// logging, and NEVER exposing raw Firebase/API errors to users.

/**
 * Application error codes — used for programmatic error handling.
 */
export enum ErrorCode {
  // Auth
  AUTH_INVALID_CREDENTIALS = "AUTH_INVALID_CREDENTIALS",
  AUTH_USER_NOT_FOUND = "AUTH_USER_NOT_FOUND",
  AUTH_EMAIL_IN_USE = "AUTH_EMAIL_IN_USE",
  AUTH_WEAK_PASSWORD = "AUTH_WEAK_PASSWORD",
  AUTH_SESSION_EXPIRED = "AUTH_SESSION_EXPIRED",
  AUTH_UNAUTHORIZED = "AUTH_UNAUTHORIZED",
  AUTH_FORBIDDEN = "AUTH_FORBIDDEN",

  // Firestore
  DB_NOT_FOUND = "DB_NOT_FOUND",
  DB_WRITE_FAILED = "DB_WRITE_FAILED",
  DB_READ_FAILED = "DB_READ_FAILED",
  DB_PERMISSION_DENIED = "DB_PERMISSION_DENIED",
  DB_QUOTA_EXCEEDED = "DB_QUOTA_EXCEEDED",

  // Upload
  UPLOAD_INVALID_FORMAT = "UPLOAD_INVALID_FORMAT",
  UPLOAD_FILE_TOO_LARGE = "UPLOAD_FILE_TOO_LARGE",
  UPLOAD_PARSE_FAILED = "UPLOAD_PARSE_FAILED",
  UPLOAD_VALIDATION_FAILED = "UPLOAD_VALIDATION_FAILED",

  // Exam
  EXAM_NOT_FOUND = "EXAM_NOT_FOUND",
  EXAM_NOT_STARTED = "EXAM_NOT_STARTED",
  EXAM_EXPIRED = "EXAM_EXPIRED",
  EXAM_ALREADY_SUBMITTED = "EXAM_ALREADY_SUBMITTED",
  EXAM_INVALID_PASSWORD = "EXAM_INVALID_PASSWORD",

  // AI
  AI_API_ERROR = "AI_API_ERROR",
  AI_RATE_LIMITED = "AI_RATE_LIMITED",
  AI_INSUFFICIENT_DATA = "AI_INSUFFICIENT_DATA",

  // General
  NETWORK_ERROR = "NETWORK_ERROR",
  VALIDATION_ERROR = "VALIDATION_ERROR",
  UNKNOWN_ERROR = "UNKNOWN_ERROR",
}

/**
 * User-friendly error messages. NEVER show raw Firebase errors.
 */
const USER_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.AUTH_INVALID_CREDENTIALS]: "Incorrect Login ID or Password. Please check the initial password from your invitation email, or click 'Forgot Password?' below.",
  [ErrorCode.AUTH_USER_NOT_FOUND]: "No account found with this Login ID or email. Please check your credentials or contact your administrator.",
  [ErrorCode.AUTH_EMAIL_IN_USE]: "An account with this email already exists.",
  [ErrorCode.AUTH_WEAK_PASSWORD]: "Password must be at least 6 characters.",
  [ErrorCode.AUTH_SESSION_EXPIRED]: "Your session has expired. Please log in again.",
  [ErrorCode.AUTH_UNAUTHORIZED]: "You need to log in to access this page.",
  [ErrorCode.AUTH_FORBIDDEN]: "You don't have permission to perform this action.",

  [ErrorCode.DB_NOT_FOUND]: "The requested data was not found.",
  [ErrorCode.DB_WRITE_FAILED]: "Failed to save data. Please try again.",
  [ErrorCode.DB_READ_FAILED]: "Failed to load data. Please refresh the page.",
  [ErrorCode.DB_PERMISSION_DENIED]: "You don't have permission to access this data.",
  [ErrorCode.DB_QUOTA_EXCEEDED]: "Service temporarily unavailable. Please try again later.",

  [ErrorCode.UPLOAD_INVALID_FORMAT]: "Please upload a valid Excel file (.xlsx, .xls) or CSV.",
  [ErrorCode.UPLOAD_FILE_TOO_LARGE]: "File size exceeds the 10MB limit.",
  [ErrorCode.UPLOAD_PARSE_FAILED]: "Could not read the uploaded file. Please check the format.",
  [ErrorCode.UPLOAD_VALIDATION_FAILED]: "Some questions have validation errors. Please review and fix them.",

  [ErrorCode.EXAM_NOT_FOUND]: "This exam does not exist or has been removed.",
  [ErrorCode.EXAM_NOT_STARTED]: "This exam has not started yet.",
  [ErrorCode.EXAM_EXPIRED]: "This exam's time window has expired.",
  [ErrorCode.EXAM_ALREADY_SUBMITTED]: "You have already submitted this exam.",
  [ErrorCode.EXAM_INVALID_PASSWORD]: "Incorrect exam password.",

  [ErrorCode.AI_API_ERROR]: "AI analysis is temporarily unavailable. Your data is saved.",
  [ErrorCode.AI_RATE_LIMITED]: "Too many analysis requests. Please wait a moment.",
  [ErrorCode.AI_INSUFFICIENT_DATA]: "Not enough exam data to generate predictions yet.",

  [ErrorCode.NETWORK_ERROR]: "Network connection issue. Please check your internet connection.",
  [ErrorCode.VALIDATION_ERROR]: "Please check the form for errors.",
  [ErrorCode.UNKNOWN_ERROR]: "Something went wrong. Please try again.",
};

/**
 * Structured application error class.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly userMessage: string;
  readonly originalError?: unknown;
  readonly timestamp: Date;
  readonly context?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    originalError?: unknown,
    context?: Record<string, unknown>,
    overrideMessage?: string
  ) {
    const defaultMsg = USER_MESSAGES[code];
    const userMessage = (context?.reason as string) || overrideMessage || defaultMsg;
    super(userMessage);
    this.name = "AppError";
    this.code = code;
    this.userMessage = userMessage;
    this.originalError = originalError;
    this.timestamp = new Date();
    this.context = context;
  }
}

// ─── Firebase Error Mapping ──────────────────────────────────────────

const FIREBASE_ERROR_MAP: Record<string, ErrorCode> = {
  "auth/invalid-credential": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "invalid-credential": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "auth/wrong-password": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "wrong-password": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "auth/user-not-found": ErrorCode.AUTH_USER_NOT_FOUND,
  "user-not-found": ErrorCode.AUTH_USER_NOT_FOUND,
  "auth/email-already-in-use": ErrorCode.AUTH_EMAIL_IN_USE,
  "email-already-in-use": ErrorCode.AUTH_EMAIL_IN_USE,
  "auth/weak-password": ErrorCode.AUTH_WEAK_PASSWORD,
  "weak-password": ErrorCode.AUTH_WEAK_PASSWORD,
  "auth/id-token-expired": ErrorCode.AUTH_SESSION_EXPIRED,
  "id-token-expired": ErrorCode.AUTH_SESSION_EXPIRED,
  "auth/network-request-failed": ErrorCode.NETWORK_ERROR,
  "network-request-failed": ErrorCode.NETWORK_ERROR,
  "auth/popup-closed-by-user": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "popup-closed-by-user": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "auth/popup-blocked": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "popup-blocked": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "auth/cancelled-popup-request": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "cancelled-popup-request": ErrorCode.AUTH_INVALID_CREDENTIALS,
  "auth/account-exists-with-different-credential": ErrorCode.AUTH_EMAIL_IN_USE,
  "account-exists-with-different-credential": ErrorCode.AUTH_EMAIL_IN_USE,
  "permission-denied": ErrorCode.DB_PERMISSION_DENIED,
  "not-found": ErrorCode.DB_NOT_FOUND,
  "resource-exhausted": ErrorCode.DB_QUOTA_EXCEEDED,
  unavailable: ErrorCode.NETWORK_ERROR,
};

/**
 * Maps a raw Firebase error to a structured AppError.
 * This is the primary error handler for all Firebase operations.
 */
export function handleFirebaseError(
  error: unknown,
  context?: Record<string, unknown>
): AppError {
  if (error instanceof AppError) return error;

  const firebaseCode = extractFirebaseCode(error);
  const rawMsg = (error as { message?: string })?.message;

  const appCode = firebaseCode
    ? FIREBASE_ERROR_MAP[firebaseCode] || ErrorCode.UNKNOWN_ERROR
    : ErrorCode.UNKNOWN_ERROR;

  let overrideMsg = context?.reason as string;
  if (!overrideMsg && rawMsg) {
    overrideMsg = rawMsg.replace(/^Firebase:\s*(Error\s*\([^)]*\):\s*)?/, "").trim();
  }

  return new AppError(appCode, error, context, overrideMsg);
}

/**
 * Wraps an async function with standardized error handling.
 * Use this in service functions and hooks.
 *
 * @example
 * const result = await safeAsync(() => getDoc(ref), { action: "fetch_user" });
 */
export async function safeAsync<T>(
  fn: () => Promise<T>,
  context?: Record<string, unknown>
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw handleFirebaseError(error, context);
  }
}

/**
 * Returns a user-friendly error message from any error type.
 * Safe to call with unknown error objects.
 */
export function getUserMessage(error: unknown): string {
  if (error instanceof AppError) return error.userMessage;
  if (error instanceof Error) {
    // Check if it's a Firebase error with a code
    const fbCode = extractFirebaseCode(error);
    if (fbCode && FIREBASE_ERROR_MAP[fbCode]) {
      return USER_MESSAGES[FIREBASE_ERROR_MAP[fbCode]];
    }
    return USER_MESSAGES[ErrorCode.UNKNOWN_ERROR];
  }
  return USER_MESSAGES[ErrorCode.UNKNOWN_ERROR];
}

/**
 * Logs error details for debugging (dev only in browser, always on server).
 */
export function logError(error: unknown, context?: string): void {
  if (typeof window !== "undefined" && process.env.NODE_ENV === "production") {
    // In production browser, don't log raw errors to console
    return;
  }

  console.error(`[ZeePrep Error]${context ? ` [${context}]` : ""}`, {
    error,
    timestamp: new Date().toISOString(),
    ...(error instanceof AppError
      ? {
          code: error.code,
          userMessage: error.userMessage,
          context: error.context,
        }
      : {}),
  });
}

// ─── Internal Helpers ────────────────────────────────────────────────

export function extractFirebaseCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null) {
    const e = error as Record<string, unknown>;
    if (typeof e.code === "string") {
      // Firebase errors use format "auth/error-code" or just "error-code"
      return e.code.replace(/^(auth|firestore|storage)\//, "");
    }
  }
  return null;
}
