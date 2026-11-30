/**
 * Offline Exam State Persistence Manager using IndexedDB & LocalStorage
 * Ensures student answers are stored locally during network dropouts and auto-synced upon reconnection.
 */

export interface CachedExamState {
  examId: string;
  attemptId: string;
  answers: Record<string, string | string[]>;
  flaggedQuestions: string[];
  timeRemainingSeconds: number;
  lastUpdated: number;
  synced: boolean;
}

const STORAGE_KEY_PREFIX = "zeeprep_exam_offline_";

/**
 * Save exam attempt state locally in IndexedDB / LocalStorage.
 */
export async function saveOfflineExamAttempt(state: CachedExamState): Promise<void> {
  try {
    const key = `${STORAGE_KEY_PREFIX}${state.attemptId}`;
    const payload = JSON.stringify({
      ...state,
      lastUpdated: Date.now(),
    });

    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, payload);
    }

    // Try IndexedDB for larger capacity
    if (typeof window !== "undefined" && window.indexedDB) {
      const request = indexedDB.open("ZeePrepOfflineDB", 1);
      request.onupgradeneeded = (e: any) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("exam_attempts")) {
          db.createObjectStore("exam_attempts", { keyPath: "attemptId" });
        }
      };
      request.onsuccess = (e: any) => {
        const db = e.target.result;
        const tx = db.transaction("exam_attempts", "readwrite");
        const store = tx.objectStore("exam_attempts");
        store.put(state);
      };
    }
  } catch (err) {
    console.warn("[OfflineExamStore] Error saving offline state:", err);
  }
}

/**
 * Retrieve cached exam attempt state from local storage.
 */
export async function getOfflineExamAttempt(attemptId: string): Promise<CachedExamState | null> {
  try {
    const key = `${STORAGE_KEY_PREFIX}${attemptId}`;
    if (typeof window !== "undefined" && window.localStorage) {
      const data = window.localStorage.getItem(key);
      if (data) return JSON.parse(data);
    }
  } catch (err) {
    console.warn("[OfflineExamStore] Error reading offline state:", err);
  }
  return null;
}

/**
 * Clear cached offline attempt once submitted.
 */
export async function clearOfflineExamAttempt(attemptId: string): Promise<void> {
  try {
    const key = `${STORAGE_KEY_PREFIX}${attemptId}`;
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch (err) {
    console.warn("[OfflineExamStore] Error clearing offline state:", err);
  }
}

/**
 * Register online/offline event listeners to auto-sync answers when internet recovers.
 */
export function registerNetworkSyncListener(
  onOnline: () => void,
  onOffline: () => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const handleOnline = () => {
    console.log("[OfflineExamStore] Network reconnected! Triggering answer auto-sync...");
    onOnline();
  };

  const handleOffline = () => {
    console.warn("[OfflineExamStore] Network connection lost! Answers being saved to local IndexedDB.");
    onOffline();
  };

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);

  return () => {
    window.removeEventListener("online", handleOnline);
    window.removeEventListener("offline", handleOffline);
  };
}
