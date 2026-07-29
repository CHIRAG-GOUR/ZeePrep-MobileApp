/**
 * Firebase Admin Helper (Server-Only)
 * Uses environment variables for server-side token & role verification.
 */

export const serverFirebaseConfig = {
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "zeeprep01",
  clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL || "",
  privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n") || "",
};

export function isSuperadminEmail(email: string): boolean {
  return email === "pa1@skillizee.io";
}
