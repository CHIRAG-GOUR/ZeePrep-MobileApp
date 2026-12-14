import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
} from "firebase/auth";
import { auth } from "./firebase";
import { getDocument, setDocument, queryDocuments, COLLECTIONS, where } from "./firestore";
import { generateLoginId } from "./auth-provisioning";
import { Timestamp } from "firebase/firestore";
import { safeAsync, AppError, ErrorCode } from "./errors";
import type { User } from "@/types";
import { RECOGNIZED_SCHOOL_DOMAINS } from "./constants";

export { RECOGNIZED_SCHOOL_DOMAINS };

/**
 * Checks if an email belongs to a recognized student/school domain.
 */
export function isRecognizedSchoolDomain(email: string): boolean {
  if (!email || !email.includes("@")) return false;
  const domain = email.toLowerCase().trim().split("@")[1];
  return RECOGNIZED_SCHOOL_DOMAINS.some(
    (sd) => domain === sd || domain.endsWith("." + sd)
  );
}

// ─── 1. Student Email + Password Registration ──────────────────────────

export async function registerStudentEmailPassword(data: {
  schoolId?: string;
  schoolName?: string;
  name: string;
  email: string;
  password: string;
  board: string;
  grade: string;
  section: string;
  stream?: string;
  phone?: string;
}): Promise<User> {
  return safeAsync(async () => {
    const cleanEmail = data.email.toLowerCase().trim();

    // Check duplicate in Firestore
    try {
      const existingUsers = await queryDocuments<User>(COLLECTIONS.USERS, [
        where("email", "==", cleanEmail),
      ]);
      if (existingUsers.length > 0) {
        throw new Error(`An account with email ${cleanEmail} already exists. Please sign in instead.`);
      }
    } catch (e: any) {
      if (e?.message?.includes("already exists")) throw e;
    }

    // 1. Create Firebase Auth student account
    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, cleanEmail, data.password);
    } catch (authErr: any) {
      if (authErr?.code === "auth/email-already-in-use") {
        throw new Error(`An account with email ${cleanEmail} already exists. Please sign in instead.`);
      }
      throw authErr;
    }

    // 2. Send email verification
    try {
      await sendEmailVerification(cred.user);
    } catch { }

    const loginId = generateLoginId("student");
    const now = Timestamp.now();

    // 3. Create Firestore student profile
    const newUser: User = {
      uid: cred.user.uid,
      loginId,
      name: data.name.trim(),
      email: cleanEmail,
      role: "student", // STRICT STUDENT ROLE
      status: "pending", // the school's admin approves self sign-ups
      approvalStatus: "pending",
      emailVerified: cred.user.emailVerified || false,
      board: data.board || "CBSE",
      grade: data.grade,
      section: data.section,
      stream: data.stream || "",
      phone: data.phone || "",
      classIds: [`class-${data.grade}`],
      schoolName: data.schoolName || (isRecognizedSchoolDomain(cleanEmail) ? "Cambridge Court Group Of Schools" : "Independent Prep Student"),
      schoolId: data.schoolId || "",
      createdAt: now,
      updatedAt: now,
      createdBy: "self_student",
    };

    await setDocument(COLLECTIONS.USERS, cred.user.uid, newUser);

    // Reserve Login ID
    await setDocument(COLLECTIONS.LOGIN_IDS, loginId, {
      uid: cred.user.uid,
      email: cleanEmail,
      role: "student",
      createdAt: now,
    });

    return newUser;
  }, { action: "registerStudentEmailPassword", email: data.email });
}

// ─── 2. Student Google Sign-In Registration ────────────────────────────

export async function registerStudentGoogle(data: {
  schoolId?: string;
  schoolName?: string;
  board: string;
  grade: string;
  section: string;
  stream?: string;
  phone?: string;
}): Promise<User> {
  return safeAsync(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new AppError(ErrorCode.AUTH_UNAUTHORIZED, null, {
        reason: "No active Google session found. Please sign in with Google first.",
      });
    }

    const cleanEmail = currentUser.email.toLowerCase().trim();

    // Check if user profile already exists
    const existingDoc = await getDocument<User>(COLLECTIONS.USERS, currentUser.uid);
    if (existingDoc) {
      return existingDoc;
    }

    const loginId = generateLoginId("student");
    const now = Timestamp.now();

    const newUser: User = {
      uid: currentUser.uid,
      loginId,
      name: currentUser.displayName || cleanEmail.split("@")[0],
      email: cleanEmail,
      role: "student", // STRICT STUDENT ROLE
      status: "pending", // the school's admin approves self sign-ups
      approvalStatus: "pending",
      emailVerified: true,
      avatarUrl: currentUser.photoURL || "",
      board: data.board || "CBSE",
      grade: data.grade,
      section: data.section,
      stream: data.stream || "",
      phone: data.phone || "",
      classIds: [`class-${data.grade}`],
      schoolName: data.schoolName || (isRecognizedSchoolDomain(cleanEmail) ? "Cambridge Court Group Of Schools" : "Independent Prep Student"),
      schoolId: data.schoolId || "",
      createdAt: now,
      updatedAt: now,
      createdBy: "self_google_student",
      googleUid: currentUser.uid,
    };

    await setDocument(COLLECTIONS.USERS, currentUser.uid, newUser);

    await setDocument(COLLECTIONS.LOGIN_IDS, loginId, {
      uid: currentUser.uid,
      email: cleanEmail,
      role: "student",
      createdAt: now,
    });

    return newUser;
  }, { action: "registerStudentGoogle" });
}
