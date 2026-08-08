import { setDocument, COLLECTIONS } from "./firestore";
import { Timestamp } from "firebase/firestore";
import type { User, UserRole, LoginIdMapping } from "@/types";

// ─── Generate Unique Login ID ─────────────────────────────────────────

export function generateLoginId(role: UserRole): string {
  const prefixes: Record<string, string> = {
    teacher: "TCH",
    admin: "ADM",
    student: "STU",
    superadmin: "SUP",
  };
  const prefix = prefixes[role] || "USR";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ZP-${prefix}-${rand}`;
}

/**
 * Provision user in Firestore (users doc + loginIds index doc)
 * NEVER stores passwords or sensitive credentials.
 */
export async function provisionFullUserProfile(data: {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  loginId: string;
  schoolName?: string;
  grade?: string;
  classIds?: string[];
  subjectIds?: string[];
  employeeId?: string;
  invitedBy?: string;
}): Promise<User> {
  const now = Timestamp.now();
  
  const userDoc: User = {
    uid: data.uid,
    loginId: data.loginId,
    name: data.name,
    email: data.email.toLowerCase().trim(),
    role: data.role,
    status: "active",
    schoolName: data.schoolName || "Cambridge Court World School",
    grade: data.grade || "6",
    classIds: data.classIds || [`class-${data.grade || "6"}`],
    subjectIds: data.subjectIds || [],
    employeeId: data.employeeId || "",
    phone: "",
    isOnline: false,
    lastSeenAt: now,
    lastLoginAt: undefined,
    invitedBy: data.invitedBy || "",
    invitedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  // 1. Write user document
  await setDocument(COLLECTIONS.USERS, data.uid, userDoc);

  // 2. Write loginId doc
  const loginIdMapping: LoginIdMapping = {
    uid: data.uid,
    email: data.email.toLowerCase().trim(),
    role: data.role,
    createdAt: now,
  };
  await setDocument(COLLECTIONS.LOGIN_IDS, data.loginId, loginIdMapping);

  return userDoc;
}
