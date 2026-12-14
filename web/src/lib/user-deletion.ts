import { inMySchool } from "@/lib/firestore";
import { deleteDocument, COLLECTIONS, queryDocuments, where } from "./firestore";
import { safeAsync } from "./errors";
import { auth } from "./firebase";

export interface DeleteUserResult {
  success: boolean;
  message: string;
}

const DELETE_USER_URL = "https://us-central1-zeeprep01.cloudfunctions.net/deleteUserAccount";

/**
 * Permanently deletes a user. The deleteUserAccount Cloud Function (admin, superadmin, or the
 * user themselves, verified from the caller's ID token) removes the Firebase Auth account,
 * the profile, the Login ID and the leaderboard entry. Invitations for the email are then
 * removed here. Success is reported only when the server confirms the deletion.
 */
export async function deleteUserCompletely(user: {
  uid: string;
  name: string;
  email: string;
  loginId?: string;
  role?: string;
}): Promise<DeleteUserResult> {
  return safeAsync(async () => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      return { success: false, message: "Your session expired. Sign in again to delete this user." };
    }

    let response: Response;
    try {
      response = await fetch(DELETE_USER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ uid: user.uid, loginId: user.loginId }),
      });
    } catch (fnErr) {
      console.error("[deleteUserCompletely] Could not reach deleteUserAccount:", fnErr);
      return { success: false, message: "Could not reach the server. Check your connection and try again." };
    }

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      console.warn("[deleteUserCompletely] deleteUserAccount failed:", response.status, text);
      return {
        success: false,
        message: response.status === 403
          ? "You do not have permission to delete this user."
          : `The user was not deleted (server error ${response.status}). Try again.`,
      };
    }

    // Invitations are admin-managed; failure here does not undo the deletion.
    try {
      const invs = await queryDocuments<{ id?: string }>(COLLECTIONS.INVITATIONS, [
        where("email", "==", user.email.toLowerCase().trim()),
        ...inMySchool(),
      ]);
      for (const inv of invs) {
        if (inv.id) await deleteDocument(COLLECTIONS.INVITATIONS, inv.id);
      }
    } catch (e) {
      console.warn("Error cleaning up invitations for deleted user:", e);
    }

    return {
      success: true,
      message: `User ${user.name} (${user.email}) has been permanently deleted.`,
    };
  }, { action: "deleteUserCompletely", uid: user.uid });
}
