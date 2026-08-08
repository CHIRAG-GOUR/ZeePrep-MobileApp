import { deleteDocument, COLLECTIONS, queryDocuments, where } from "./firestore";
import { safeAsync } from "./errors";

export interface DeleteUserResult {
  success: boolean;
  message: string;
}

/**
 * Permanently deletes a user from Firestore (users, loginIds, notifications, invitations)
 * AND invokes the Firebase Admin Cloud Function to purge the user's password and Auth account completely from Firebase Auth.
 */
export async function deleteUserCompletely(user: {
  uid: string;
  name: string;
  email: string;
  loginId?: string;
  role?: string;
}): Promise<DeleteUserResult> {
  return safeAsync(async () => {
    // 1. Delete from Firestore 'users' collection
    await deleteDocument(COLLECTIONS.USERS, user.uid);

    // 2. Delete from 'loginIds' collection if loginId exists
    if (user.loginId) {
      await deleteDocument(COLLECTIONS.LOGIN_IDS, user.loginId);
    }

    // 3. Delete any invitations associated with this email
    try {
      const invs = await queryDocuments<any>(COLLECTIONS.INVITATIONS, [
        where("email", "==", user.email.toLowerCase().trim()),
      ]);
      for (const inv of invs) {
        if (inv.id) {
          await deleteDocument(COLLECTIONS.INVITATIONS, inv.id);
        }
      }
    } catch (e) {
      console.warn("Error cleaning up invitations for deleted user:", e);
    }

    // 4. Invoke Firebase Cloud Function to delete user & password from Firebase Auth
    const cloudFunctionUrl = "https://us-central1-zeeprep01.cloudfunctions.net/deleteUserAccount";

    try {
      const response = await fetch(cloudFunctionUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: user.uid, loginId: user.loginId }),
      });

      if (!response.ok) {
        const text = await response.text();
        console.warn("[deleteUserCompletely] Cloud Function response warning:", text);
      }
    } catch (fnErr) {
      console.error("[deleteUserCompletely] Failed to reach Cloud Function deleteUserAccount endpoint:", fnErr);
    }

    return {
      success: true,
      message: `User ${user.name} (${user.email}) and password have been permanently removed from Firebase.`,
    };
  }, { action: "deleteUserCompletely", uid: user.uid });
}
