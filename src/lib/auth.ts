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
} from "firebase/auth";
import { auth } from "./firebase";
import { getDocument, setDocument, queryDocuments, COLLECTIONS, where } from "./firestore";
import { Timestamp } from "firebase/firestore";
import { safeAsync, AppError, ErrorCode, extractFirebaseCode } from "./errors";
import type { User, UserRole } from "@/types";

export async function configureAuthPersistence(rememberMe: boolean = true): Promise<void> {
  const persistence = rememberMe ? browserLocalPersistence : browserSessionPersistence;
  await setPersistence(auth, persistence).catch((err) => {
    console.warn("[Auth] Persistence configuration notice:", err);
  });
}

// ─── Sign In ─────────────────────────────────────────────────────────

export async function signIn(
  email: string,
  password: string
): Promise<User> {
  return safeAsync(async () => {
    let credential;
    const lowerEmail = email.toLowerCase().trim();

    try {
      credential = await signInWithEmailAndPassword(auth, lowerEmail, password);
    } catch (authErr: unknown) {
      const errCode = (authErr as { code?: string })?.code;
      if (
        (errCode === "auth/user-not-found" || errCode === "auth/invalid-credential") &&
        (lowerEmail === "tech@skillizee.io" || lowerEmail === "pa1@skillizee.io")
      ) {
        try {
          credential = await createUserWithEmailAndPassword(auth, lowerEmail, password);
        } catch {
          throw authErr;
        }
      } else {
        throw authErr;
      }
    }

    let profile = await getDocument<User>(COLLECTIONS.USERS, credential.user.uid);

    if (!profile) {
      const isSuperAdmin = lowerEmail === "tech@skillizee.io" || lowerEmail === "pa1@skillizee.io" || lowerEmail.includes("superadmin");
      const isTeacher = lowerEmail.includes("teacher");
      const role: UserRole = isSuperAdmin ? "superadmin" : isTeacher ? "teacher" : "student";

      profile = {
        uid: credential.user.uid,
        name: lowerEmail === "tech@skillizee.io" ? "Tech SuperAdmin" : lowerEmail.split("@")[0].toUpperCase(),
        email: lowerEmail,
        role,
        status: "active",
        schoolName: "Cambridge Court Group Of Schools",
        grade: "12",
        classIds: ["6", "class-6"],
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        lastLoginAt: Timestamp.now(),
      };
      await setDocument(COLLECTIONS.USERS, credential.user.uid, profile);
    } else {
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
      await setDocument(COLLECTIONS.USERS, credential.user.uid, {
        lastLoginAt: Timestamp.now(),
      });
    }

    return profile!;
  }, { action: "signIn", email });
}

// ─── Google Sign In ──────────────────────────────────────────────────

export async function signInWithGoogle(): Promise<User> {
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

      if (errCode === 'auth/account-exists-with-different-credential') {
        const userEmail = errObj?.customData?.email?.toLowerCase().trim();
        if (userEmail) {
          const existingByEmail = await queryDocuments<User>(COLLECTIONS.USERS, [
            where("email", "==", userEmail),
          ]);
          if (existingByEmail.length > 0) {
            return existingByEmail[0];
          }
        }
      }

      throw popupErr;
    }

    const userEmail = (credential?.user?.email || "").toLowerCase().trim();
    const userUid = credential?.user?.uid || "";

    if (!userUid) {
      throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
        reason: "Could not retrieve Google user profile details.",
      });
    }

    let profile = await getDocument<User>(COLLECTIONS.USERS, userUid);

    if (!profile && userEmail) {
      // Search for existing registered platform account by email (e.g. pa1@skillizee.io or tech@skillizee.io)
      const existingByEmail = await queryDocuments<User>(COLLECTIONS.USERS, [
        where("email", "==", userEmail),
      ]);

      if (existingByEmail.length > 0) {
        profile = existingByEmail[0];
        try {
          await setDocument(COLLECTIONS.USERS, profile.uid, {
            googleUid: userUid,
            lastLoginAt: Timestamp.now(),
          });
          if (profile.uid !== userUid) {
            await setDocument(COLLECTIONS.USERS, userUid, {
              ...profile,
              uid: userUid,
              googleUid: userUid,
              lastLoginAt: Timestamp.now(),
            });
          }
        } catch { }
      }
    }

    if (!profile) {
      const isSuperAdmin = userEmail === "tech@skillizee.io" || userEmail === "pa1@skillizee.io" || (userEmail ? userEmail.includes("superadmin") : false);
      const isTeacher = userEmail ? userEmail.includes("teacher") : false;
      const role: UserRole = isSuperAdmin ? "superadmin" : isTeacher ? "teacher" : "student";

      profile = {
        uid: userUid,
        name: (credential?.user?.displayName || (userEmail ? userEmail.split("@")[0].toUpperCase() : "Student User")),
        email: userEmail,
        role: role,
        status: "active",
        schoolName: "Cambridge Court Group Of Schools",
        grade: "10",
        classIds: ["10", "class-10"],
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        lastLoginAt: Timestamp.now(),
      };
      await setDocument(COLLECTIONS.USERS, userUid, profile);
    } else {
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
      if (!profile.role) {
        const isSuperAdmin = userEmail === "tech@skillizee.io" || userEmail === "pa1@skillizee.io" || (userEmail ? userEmail.includes("superadmin") : false);
        const isTeacher = userEmail ? userEmail.includes("teacher") : false;
        profile.role = isSuperAdmin ? "superadmin" : isTeacher ? "teacher" : "student";
      }
      try {
        await setDocument(COLLECTIONS.USERS, profile.uid, {
          role: profile.role,
          lastLoginAt: Timestamp.now(),
        });
      } catch { }
    }

    if (!profile || !profile.role) {
      throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
        reason: "Could not initialize user role. Please try again.",
      });
    }

    return profile;
  }, { action: "signInWithGoogle" });
}

// ─── Sign Out ────────────────────────────────────────────────────────

export async function signOut(): Promise<void> {
  return safeAsync(async () => {
    const currentUser = auth.currentUser;
    if (currentUser?.uid) {
      try {
        await setDocument(COLLECTIONS.USERS, currentUser.uid, {
          lastLogoutAt: Timestamp.now(),
        });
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

    // Dispatch Super Admin Invitation Email asynchronously
    try {
      fetch("/api/email/welcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "admin_invitation",
          name: userData.name,
          email: email,
          password: password,
          role: userData.role,
        }),
      }).catch(() => {});
    } catch { }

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

    // Dispatch Student Self-Signup Welcome Email asynchronously
    try {
      fetch("/api/email/welcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "welcome",
          name: userData.name,
          email: email,
          schoolName: userData.schoolName || "Cambridge Court World School",
        }),
      }).catch(() => {});
    } catch { }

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