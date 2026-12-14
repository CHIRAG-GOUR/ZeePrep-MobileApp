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
  GoogleAuthProvider,
  signInWithPopup,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  verifyPasswordResetCode,
  confirmPasswordReset,
} from "firebase/auth";
import { auth, functions } from "./firebase";
import { httpsCallable } from "firebase/functions";
import { getDocument, setDocument, queryDocuments, COLLECTIONS, where, mySchoolId } from "./firestore";
import { provisionFullUserProfile, generateLoginId } from "./auth-provisioning";
import { Timestamp } from "firebase/firestore";
import { safeAsync, AppError, ErrorCode, extractFirebaseCode } from "./errors";
import { resolveLoginIdToEmail } from "./exam-session";
import type { User, UserRole, Invitation, LoginIdMapping } from "@/types";

// ─── Cloud Function URLs ─────────────────────────────────────────────
const CF_BASE = "https://us-central1-zeeprep01.cloudfunctions.net";

export async function configureAuthPersistence(rememberMe: boolean = true): Promise<void> {
  const persistence = rememberMe ? browserLocalPersistence : browserSessionPersistence;
  await setPersistence(auth, persistence).catch((err) => {
    console.warn("[Auth] Persistence configuration notice:", err);
  });
}

// ─── Audit Logger ────────────────────────────────────────────────────

async function logLoginAudit(event: string, data: Record<string, unknown>): Promise<void> {
  try {
    const auditId = `la_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    await setDocument(COLLECTIONS.LOGIN_AUDIT, auditId, {
      id: auditId,
      event,
      ...data,
      timestamp: Timestamp.now(),
    });
  } catch {
    // Audit logging should never block auth flow
  }
}

// ─── Presence Helpers ────────────────────────────────────────────────

export async function updatePresence(uid: string, online: boolean): Promise<void> {
  try {
    // Separate doc so the heartbeat never rewrites (and re-triggers functions on) users/{uid}.
    await setDocument(COLLECTIONS.PRESENCE, uid, {
      isOnline: online,
      lastSeenAt: Timestamp.now(),
      schoolId: mySchoolId(), // admins see only their own school's online users
    });
  } catch {
    // Presence update should not block
  }
}

let presenceInterval: ReturnType<typeof setInterval> | null = null;

export function startPresenceHeartbeat(uid: string): void {
  stopPresenceHeartbeat();
  // Immediately mark online
  updatePresence(uid, true);
  // Heartbeat every 60 seconds
  // Skipped while the tab is hidden: background tabs of thousands of users add up.
  presenceInterval = setInterval(() => {
    if (typeof document === "undefined" || !document.hidden) updatePresence(uid, true);
  }, 60_000);
}

export function stopPresenceHeartbeat(): void {
  if (presenceInterval) {
    clearInterval(presenceInterval);
    presenceInterval = null;
  }
}

// ─── Sign In ─────────────────────────────────────────────────────────
// Supports: email, Login ID (e.g. ZP-TCH-7K4M92), or employee ID

export async function signIn(
  emailOrLoginId: string,
  password: string
): Promise<User> {
  return safeAsync(async () => {
    let credential;
    const rawInput = emailOrLoginId.trim();
    const cleanInput = rawInput.toLowerCase();

    // Determine if input is a Login ID (starts with ZP-) or email
    let resolvedEmail = cleanInput;
    let resolvedLoginId: string | undefined;

    // Check if input is a Login ID (starts with ZP-, TCH-, ADM-, STU-, SUP-) or does not contain '@'
    const isLoginId = /^(ZP-|TCH-|ADM-|STU-|SUP-)/i.test(rawInput) || !rawInput.includes("@");

    if (isLoginId) {
      // Profiles and the Login ID index are not publicly readable; a Cloud Function resolves the
      // ID (loginIds, users.loginId, or an invitation's initialUserId) to the sign-in email.
      const email = await resolveLoginIdToEmail(rawInput);
      if (email) {
        resolvedEmail = email.toLowerCase().trim();
        resolvedLoginId = rawInput.toUpperCase();
      } else {
        throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
          reason: `Login ID '${rawInput}' was not found. Please check your Login ID or enter your registered email address instead.`,
        });
      }
    }

    // Safety check: ensure resolvedEmail is actually an email format
    if (!resolvedEmail.includes("@")) {
      throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
        reason: `Login ID '${rawInput}' could not be matched to an account email. Please enter your email address to sign in.`,
      });
    }

    // Attempt Firebase Auth sign in
    try {
      credential = await signInWithEmailAndPassword(auth, resolvedEmail, password);
    } catch (authErr: unknown) {
      const errCode = (authErr as { code?: string })?.code;

      if (errCode === "auth/user-not-found") {
        await logLoginAudit("LOGIN_FAILED", { email: resolvedEmail, loginId: resolvedLoginId, reason: "User not found in Firebase Auth" });
        throw new AppError(ErrorCode.AUTH_USER_NOT_FOUND, null, {
          reason: `No registered account found for ${resolvedEmail}. Please check your Login ID or click 'Create Teacher Account' if you are a new teacher.`,
        });
      }
      if (errCode === "auth/wrong-password" || errCode === "auth/invalid-credential") {
        await logLoginAudit("LOGIN_FAILED", { email: resolvedEmail, loginId: resolvedLoginId, reason: "Wrong password" });
        throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
          reason: `Incorrect password for ${resolvedEmail}. Please check your password, or click 'Forgot Password?' to reset it.`,
        });
      }
      if (errCode === "auth/too-many-requests") {
        throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
          reason: "Too many failed login attempts. Please wait a few minutes and try again.",
        });
      }
      if (errCode === "auth/network-request-failed") {
        throw new AppError(ErrorCode.NETWORK_ERROR, null, {
          reason: "Network connection failed. Please check your internet connection.",
        });
      }
      if (errCode === "auth/user-disabled") {
        throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
          reason: "Your account has been disabled. Please contact your administrator.",
        });
      }

      await logLoginAudit("LOGIN_FAILED", { email: resolvedEmail, loginId: resolvedLoginId, reason: errCode || "Unknown auth error" });
      throw authErr;
    }

    // Auth succeeded — now get user profile from Firestore
    let profile = await getDocument<User>(COLLECTIONS.USERS, credential.user.uid);

    // Roles are never derived from an email address: every account, superadmins included,
    // needs a users/{uid} profile (see scripts/provision-accounts.mjs in the mobile repository).
    if (!profile) {
      await logLoginAudit("LOGIN_FAILED", { uid: credential.user.uid, email: resolvedEmail, reason: "No Firestore profile" });
      throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
        reason: "Account not registered. If you are a student, please sign up. If you are a teacher/admin, contact your SuperAdmin.",
      });
    }

    // Check account status
    // Trusted-domain teachers are activated on the server once their email is verified.
    if (profile.status === "pending" && (profile as { approvalStatus?: string }).approvalStatus === "pending_verification") {
      await credential.user.reload().catch(() => {});
      if (credential.user.emailVerified) {
        try {
          await credential.user.getIdToken(true); // refresh so the token carries email_verified
          await httpsCallable(functions, "activateVerifiedTeacher")({});
          profile = (await getDocument<User>(COLLECTIONS.USERS, credential.user.uid)) || profile;
        } catch (activationErr) {
          console.warn("[Auth] Teacher activation failed:", activationErr);
        }
      } else {
        throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
          reason: "Please verify your work email first: open the link we sent you, then sign in again.",
        });
      }
    }

    if (profile.status === "pending") {
      await logLoginAudit("LOGIN_FAILED", { uid: profile.uid, loginId: profile.loginId, reason: "Account pending approval" });
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: pendingMessage(profile),
      });
    }

    if (profile.status === "rejected") {
      await logLoginAudit("LOGIN_FAILED", { uid: profile.uid, loginId: profile.loginId, reason: "Account rejected" });
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: "Your teacher registration request was rejected by Super Admin. Please contact your Administrator.",
      });
    }

    if (profile.status === "blocked" || profile.status === "disabled") {
      await logLoginAudit("LOGIN_FAILED", { uid: profile.uid, loginId: profile.loginId, reason: "Account disabled/blocked" });
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: "Your account has been disabled. Please contact your administrator.",
      });
    }
    if (profile.status === "inactive") {
      await logLoginAudit("LOGIN_FAILED", { uid: profile.uid, loginId: profile.loginId, reason: "Account inactive" });
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: "Your account is currently inactive. Please contact your administrator.",
      });
    }

    // Update last login and presence
    await setDocument(COLLECTIONS.USERS, credential.user.uid, {
      lastLoginAt: Timestamp.now(),
      isOnline: true,
      lastSeenAt: Timestamp.now(),
    });

    // Start presence heartbeat
    startPresenceHeartbeat(credential.user.uid);

    // Log successful login
    await logLoginAudit("LOGIN_SUCCESS", {
      uid: profile.uid,
      loginId: profile.loginId || resolvedLoginId || "",
      email: profile.email,
      role: profile.role,
    });

    return profile!;
  }, { action: "signIn", email: emailOrLoginId });
}

// ─── Google Sign In ──────────────────────────────────────────────────

export interface GoogleAuthResult {
  user: User | null;
  isNewUser: boolean;
  googleEmail?: string;
  googleName?: string;
}

export async function signInWithGoogle(): Promise<GoogleAuthResult> {
  return safeAsync(async () => {
    const googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    let credential;
    try {
      credential = await signInWithPopup(auth, googleProvider);
    } catch (popupErr: unknown) {
      const errObj = popupErr as { code?: string; message?: string; customData?: { email?: string } };
      const errCode = errObj?.code || extractFirebaseCode(popupErr);

      if (
        errCode === 'auth/popup-blocked' ||
        errCode === 'auth/popup-closed-by-user' ||
        errCode === 'auth/cancelled-popup-request'
      ) {
        throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
          reason: "Google login window was closed or blocked. Please allow popups and try again.",
        });
      }
      throw popupErr;
    }

    const userEmail = (credential?.user?.email || "").toLowerCase().trim();
    const userUid = credential?.user?.uid || "";
    const displayName = credential?.user?.displayName || "";

    if (!userUid || !userEmail) {
      throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
        reason: "Could not retrieve Google user profile details.",
      });
    }

    // 1. Check if user profile doc exists in Firestore by UID
    let profile = await getDocument<User>(COLLECTIONS.USERS, userUid);

    // 2. Fallback check by email (in case account was registered via email invitation)
    if (!profile) {
      const existingByEmail = await queryDocuments<User>(COLLECTIONS.USERS, [
        where("email", "==", userEmail),
      ]);
      if (existingByEmail.length > 0) {
        profile = existingByEmail[0];
        try {
          await setDocument(COLLECTIONS.USERS, profile.uid, {
            googleUid: userUid,
            lastLoginAt: Timestamp.now(),
            isOnline: true,
            lastSeenAt: Timestamp.now(),
          });
        } catch { }
      }
    }

    // 3. If user DOES NOT EXIST in Firestore -> DO NOT auto-create profile! Prompt Student Signup!
    if (!profile) {
      return {
        user: null,
        isNewUser: true,
        googleEmail: userEmail,
        googleName: displayName,
      };
    }

    // 5. Check status for existing user
    if (profile.status === "pending" || profile.status === "rejected") {
      await firebaseSignOut(auth).catch(() => {});
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: profile.status === "pending" ? pendingMessage(profile) : "Your registration was not approved. Please contact your school.",
      });
    }
    if (profile.status === "blocked" || profile.status === "disabled") {
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: "Your account has been disabled. Please contact your administrator.",
      });
    }
    if (profile.status === "inactive") {
      throw new AppError(ErrorCode.AUTH_FORBIDDEN, null, {
        reason: "Your account is currently inactive. Please contact your administrator.",
      });
    }

    // Update last login and presence
    try {
      await setDocument(COLLECTIONS.USERS, profile.uid, {
        lastLoginAt: Timestamp.now(),
        isOnline: true,
        lastSeenAt: Timestamp.now(),
      });
    } catch { }

    startPresenceHeartbeat(profile.uid);

    await logLoginAudit("LOGIN_SUCCESS", {
      uid: profile.uid,
      loginId: profile.loginId || "",
      email: profile.email,
      role: profile.role,
      method: "google",
    });

    return { user: profile, isNewUser: false };
  }, { action: "signInWithGoogle" });
}

// ─── Sign Out ────────────────────────────────────────────────────────

/** Students are approved by their school's admin; teachers by a superadmin. */
export function pendingMessage(profile: Pick<User, "role">): string {
  return profile.role === "student"
    ? "Your account is waiting for approval from your school's administrator. You can sign in once it is approved."
    : "Your teacher registration request is pending Super Admin approval. Access will be granted once approved.";
}

export async function signOut(): Promise<void> {
  return safeAsync(async () => {
    const currentUser = auth.currentUser;
    if (currentUser?.uid) {
      stopPresenceHeartbeat();
      try {
        await setDocument(COLLECTIONS.USERS, currentUser.uid, {
          lastLogoutAt: Timestamp.now(),
          isOnline: false,
          lastSeenAt: Timestamp.now(),
        });
        await logLoginAudit("LOGOUT", { uid: currentUser.uid });
      } catch { }
    }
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
    schoolId: string;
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
      status: "pending", // the school's admin approves self sign-ups
      approvalStatus: "pending",
      classIds: [`class-${userData.grade}`],
      grade: userData.grade,
      stream: userData.stream,
      schoolName: userData.schoolName,
      schoolId: userData.schoolId,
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

export async function signUpStudentGoogle(
  userData: {
    name: string;
    phone: string;
    schoolName: string;
    schoolId: string;
    grade: string;
    stream?: string;
    avatarUrl?: string;
  }
): Promise<User> {
  return safeAsync(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new AppError(ErrorCode.AUTH_UNAUTHORIZED, null, {
        reason: "No authenticated Google session found. Please sign in with Google first.",
      });
    }

    const uid = currentUser.uid;
    const email = currentUser.email.toLowerCase().trim();

    const newUser: User = {
      uid,
      name: userData.name || currentUser.displayName || email.split("@")[0],
      email,
      role: "student",
      status: "pending", // the school's admin approves self sign-ups
      approvalStatus: "pending",
      classIds: [`class-${userData.grade}`],
      grade: userData.grade,
      stream: userData.stream,
      schoolName: userData.schoolName,
      schoolId: userData.schoolId,
      phone: userData.phone,
      avatarUrl: userData.avatarUrl || currentUser.photoURL || "",
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      createdBy: "self_google",
    };

    // Save to Firestore with strict student role
    await setDocument(COLLECTIONS.USERS, uid, newUser);

    return newUser;
  }, { action: "signUpStudentGoogle" });
}

// ─── Password Reset ──────────────────────────────────────────────────

export async function resetPassword(email: string): Promise<void> {
  return safeAsync(async () => {
    const cleanEmail = email.toLowerCase().trim();
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://zeeprep01.web.app";

    const actionCodeSettings = {
      url: `${baseUrl}/reset-password`,
      handleCodeInApp: true,
    };

    // Standard Firebase Password Reset email with custom portal redirect
    await sendPasswordResetEmail(auth, cleanEmail, actionCodeSettings);

    try {
      await setDocument(COLLECTIONS.NOTIFICATIONS, `reset_notif_${Date.now()}`, {
        type: "PASSWORD_RESET_REQUESTED",
        email: cleanEmail,
        timestamp: Timestamp.now(),
      });
    } catch { }
  }, { action: "resetPassword", email });
}

export async function verifyResetCode(oobCode: string): Promise<string> {
  return safeAsync(async () => {
    return await verifyPasswordResetCode(auth, oobCode);
  }, { action: "verifyResetCode" });
}

export async function completePasswordReset(oobCode: string, newPassword: string): Promise<void> {
  return safeAsync(async () => {
    await confirmPasswordReset(auth, oobCode, newPassword);
    await logLoginAudit("PASSWORD_RESET_COMPLETED", { oobCode: oobCode.substring(0, 8) });
  }, { action: "completePasswordReset" });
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

    // Clear mustChangePassword flag
    await setDocument(COLLECTIONS.USERS, user.uid, {
      mustChangePassword: false,
    });

    await logLoginAudit("PASSWORD_CHANGED", { uid: user.uid });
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
  let profile = await getDocument<User>(COLLECTIONS.USERS, uid);
  if (!profile && auth.currentUser?.email) {
    const userEmail = auth.currentUser.email.toLowerCase().trim();
    try {
      const existing = await queryDocuments<User>(COLLECTIONS.USERS, [
        where("email", "==", userEmail),
      ]);
      if (existing.length > 0) {
        profile = existing[0];
      }
    } catch { }
  }
  return profile;
}