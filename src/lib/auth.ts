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
import type { User, UserRole, Invitation } from "@/types";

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
    const cleanInput = email.toLowerCase().trim();
    const rawInput = email.trim();

    try {
      // 1. Try standard Firebase Auth sign in with email/ID
      credential = await signInWithEmailAndPassword(auth, cleanInput, password);
    } catch (authErr: unknown) {
      const errCode = (authErr as { code?: string })?.code;

      // 2. If Auth fails, check if an invitation exists for this Email, Initial User ID, or Employee ID
      if (errCode === "auth/user-not-found" || errCode === "auth/invalid-credential") {
        let matchingInv: Invitation | null = null;

        try {
          // Query invitations by email
          const invsByEmail = await queryDocuments<Invitation>(COLLECTIONS.INVITATIONS, [
            where("email", "==", cleanInput),
          ]);
          if (invsByEmail.length > 0) {
            matchingInv = invsByEmail[0];
          } else {
            // Query invitations by initialUserId
            const invsById = await queryDocuments<Invitation>(COLLECTIONS.INVITATIONS, [
              where("initialUserId", "==", rawInput),
            ]);
            if (invsById.length > 0) {
              matchingInv = invsById[0];
            } else {
              // Query invitations by employeeId
              const invsByEmp = await queryDocuments<Invitation>(COLLECTIONS.INVITATIONS, [
                where("employeeId", "==", rawInput),
              ]);
              if (invsByEmp.length > 0) matchingInv = invsByEmp[0];
            }
          }
        } catch (invErr) {
          console.warn("[Auth] Invitation query error:", invErr);
        }

        if (matchingInv) {
          const invEmail = matchingInv.email.toLowerCase().trim();
          const expectedPass = matchingInv.initialPassword;
          const isPassMatch = expectedPass ? password === expectedPass : password.length >= 6;

          if (isPassMatch) {
            // Create Firebase Auth account for invited user
            try {
              credential = await createUserWithEmailAndPassword(auth, invEmail, password);
            } catch (createErr: any) {
              if (createErr?.code === "auth/email-already-in-use") {
                try {
                  credential = await signInWithEmailAndPassword(auth, invEmail, password);
                } catch {
                  throw authErr;
                }
              } else {
                throw authErr;
              }
            }

            // Create user profile in Firestore
            let userProfile = await getDocument<User>(COLLECTIONS.USERS, credential.user.uid);
            if (!userProfile) {
              userProfile = {
                uid: credential.user.uid,
                name: matchingInv.name,
                email: invEmail,
                role: matchingInv.role,
                status: "active",
                schoolName: matchingInv.schoolName || "Cambridge Court World School",
                phone: matchingInv.phone || "",
                grade: matchingInv.grade || "6",
                classIds: matchingInv.assignedClasses || [`class-${matchingInv.grade || "6"}`],
                subjectIds: matchingInv.assignedSubjects || [],
                employeeId: matchingInv.employeeId || matchingInv.initialUserId || "",
                createdAt: Timestamp.now(),
                updatedAt: Timestamp.now(),
                lastLoginAt: Timestamp.now(),
              };
              await setDocument(COLLECTIONS.USERS, credential.user.uid, userProfile);
            }

            // Mark invitation as accepted
            try {
              await setDocument(COLLECTIONS.INVITATIONS, matchingInv.token, {
                status: "accepted",
                acceptedAt: Timestamp.now(),
                used: true,
              });
            } catch {}

            return userProfile as User;
          }
        }

        // Special exception for seed SuperAdmins
        if (cleanInput === "tech@skillizee.io" || cleanInput === "pa1@skillizee.io") {
          try {
            credential = await createUserWithEmailAndPassword(auth, cleanInput, password);
          } catch {
            throw authErr;
          }
        } else {
          throw authErr;
        }
      } else {
        throw authErr;
      }
    }

    let profile = await getDocument<User>(COLLECTIONS.USERS, credential.user.uid);

    if (!profile) {
      const isSuperAdmin = cleanInput === "tech@skillizee.io" || cleanInput === "pa1@skillizee.io";

      if (!isSuperAdmin) {
        throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
          reason: "Account not registered. If you are a student, please sign up. If you are a teacher/admin, contact your SuperAdmin.",
        });
      }

      profile = {
        uid: credential.user.uid,
        name: cleanInput === "tech@skillizee.io" ? "Tech SuperAdmin" : "SuperAdmin PA1",
        email: cleanInput,
        role: "superadmin",
        status: "active",
        schoolName: "Cambridge Court Group Of Schools",
        grade: "12",
        classIds: ["12"],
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

    // 2. Fallback check by email (in case account was registered via email)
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
          });
        } catch { }
      }
    }

    // 3. Exception ONLY for seed SuperAdmins (tech@skillizee.io / pa1@skillizee.io)
    if (!profile && (userEmail === "tech@skillizee.io" || userEmail === "pa1@skillizee.io")) {
      profile = {
        uid: userUid,
        name: userEmail === "tech@skillizee.io" ? "Tech SuperAdmin" : "SuperAdmin PA1",
        email: userEmail,
        role: "superadmin",
        status: "active",
        schoolName: "Cambridge Court Group Of Schools",
        grade: "12",
        classIds: ["12"],
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        lastLoginAt: Timestamp.now(),
      };
      await setDocument(COLLECTIONS.USERS, userUid, profile);
      return { user: profile, isNewUser: false };
    }

    // 4. If user DOES NOT EXIST in Firestore -> DO NOT auto-create profile! Prompt Student Signup!
    if (!profile) {
      return {
        user: null,
        isNewUser: true,
        googleEmail: userEmail,
        googleName: displayName,
      };
    }

    // 5. Check status for existing user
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

    // Update last login
    try {
      await setDocument(COLLECTIONS.USERS, profile.uid, {
        lastLoginAt: Timestamp.now(),
      });
    } catch { }

    return { user: profile, isNewUser: false };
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

export async function signUpStudentGoogle(
  userData: {
    name: string;
    phone: string;
    schoolName: string;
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
      status: "active",
      classIds: [`class-${userData.grade}`],
      grade: userData.grade,
      stream: userData.stream,
      schoolName: userData.schoolName,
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