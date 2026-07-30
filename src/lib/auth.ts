import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updatePassword,
  onAuthStateChanged,
  User as FirebaseUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "firebase/auth";
import { auth } from "./firebase";
import { getDocument, setDocument, COLLECTIONS } from "./firestore";
import { Timestamp } from "firebase/firestore";
import { safeAsync, AppError, ErrorCode, logError } from "./errors";
import type { User, UserRole } from "@/types";

// ─── Sign In ─────────────────────────────────────────────────────────

export async function signIn(
  email: string,
  password: string
): Promise<User> {
  return safeAsync(async () => {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const profile = await getDocument<User>(COLLECTIONS.USERS, credential.user.uid);

    if (!profile) {
      throw new AppError(ErrorCode.AUTH_USER_NOT_FOUND);
    }

    if (profile.status === "blocked") {
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: "Account is blocked. Contact your administrator.",
      });
    }

    if (profile.status === "inactive") {
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: "Account is inactive. Contact your administrator.",
      });
    }

    // Update last login time
    await setDocument(COLLECTIONS.USERS, credential.user.uid, {
      lastLoginAt: Timestamp.now(),
    });

    return profile;
  }, { action: "signIn", email });
}

// ─── Sign Out ────────────────────────────────────────────────────────

export async function signOut(): Promise<void> {
  return safeAsync(async () => {
    await firebaseSignOut(auth);
    // Clear auth cookies
    if (typeof document !== "undefined") {
      document.cookie = "user_role=; path=/; max-age=0";
      document.cookie = "user_authenticated=; path=/; max-age=0";
    }
  }, { action: "signOut" });
}

// ─── Create User (Admin/Superadmin Only) ─────────────────────────────

export async function createUser(
  email: string,
  password: string,
  userData: {
    name: string;
    role: UserRole;
    classIds?: string[];
    phone?: string;
  },
  createdByUid: string
): Promise<User> {
  return safeAsync(async () => {
    // Create Firebase Auth account
    const credential = await createUserWithEmailAndPassword(auth, email, password);

    const newUser: User = {
      uid: credential.user.uid,
      name: userData.name,
      email,
      role: userData.role,
      status: "active",
      classIds: userData.classIds || [],
      phone: userData.phone || "",
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      createdBy: createdByUid,
    };

    // Save to Firestore
    await setDocument(COLLECTIONS.USERS, credential.user.uid, newUser);

    return newUser;
  }, { action: "createUser", email, role: userData.role });
}

// ─── Student Self Sign-Up ────────────────────────────────────────────

export async function signUpStudent(
  email: string,
  password: string,
  userData: {
    name: string;
    phone: string;
    schoolName: string;
    grade: string;
    stream?: string;
    avatarUrl: string;
  }
): Promise<User> {
  return safeAsync(async () => {
    // Create Firebase Auth account
    const credential = await createUserWithEmailAndPassword(auth, email, password);

    const newUser: User = {
      uid: credential.user.uid,
      name: userData.name,
      email,
      role: "student",
      status: "active",
      classIds: [`class-${userData.grade}`],
      grade: userData.grade,
      stream: userData.stream,
      schoolName: userData.schoolName,
      phone: userData.phone,
      avatarUrl: userData.avatarUrl,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      createdBy: "self",
    };

    // Save to Firestore
    await setDocument(COLLECTIONS.USERS, credential.user.uid, newUser);

    return newUser;
  }, { action: "signUpStudent", email });
}

// ─── Password Reset ──────────────────────────────────────────────────

export async function resetPassword(email: string): Promise<void> {
  return safeAsync(async () => {
    await sendPasswordResetEmail(auth, email);
  }, { action: "resetPassword", email });
}

// ─── Change Password ─────────────────────────────────────────────────

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  return safeAsync(async () => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new AppError(ErrorCode.AUTH_SESSION_EXPIRED);
    }

    // Re-authenticate before password change (Firebase requirement)
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);

    // Update password
    await updatePassword(user, newPassword);
  }, { action: "changePassword" });
}

// ─── Auth State Listener ─────────────────────────────────────────────

export function onAuthChange(
  callback: (user: FirebaseUser | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

// ─── Get User Profile ────────────────────────────────────────────────

export async function getUserProfile(uid: string): Promise<User | null> {
  return getDocument<User>(COLLECTIONS.USERS, uid);
}