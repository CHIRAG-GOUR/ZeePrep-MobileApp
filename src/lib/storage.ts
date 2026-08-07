import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  getBlob,
  UploadTask,
} from "firebase/storage";
import { storage } from "./firebase";

export function uploadFile(
  path: string,
  file: File,
  onProgress?: (progress: number) => void
): { task: UploadTask; promise: Promise<string> } {
  const storageRef = ref(storage, path);
  const task = uploadBytesResumable(storageRef, file);

  const promise = new Promise<string>((resolve, reject) => {
    task.on(
      "state_changed",
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        onProgress?.(progress);
      },
      (error) => reject(error),
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        resolve(url);
      }
    );
  });

  return { task, promise };
}

export async function getFileUrl(path: string): Promise<string> {
  const storageRef = ref(storage, path);
  return getDownloadURL(storageRef);
}

export async function deleteFile(path: string): Promise<void> {
  const storageRef = ref(storage, path);
  await deleteObject(storageRef);
}

/**
 * Downloads a binary Blob directly from Firebase Storage using the authenticated SDK transport.
 * Bypasses browser CORS policy restrictions on direct HTTP fetches.
 */
export async function downloadStorageBlob(pathOrUrl: string): Promise<Blob> {
  try {
    let storagePath = pathOrUrl;
    if (pathOrUrl.includes("/o/")) {
      const parts = pathOrUrl.split("/o/")[1]?.split("?")[0];
      if (parts) {
        storagePath = decodeURIComponent(parts);
      }
    }
    const storageRef = ref(storage, storagePath);
    return await getBlob(storageRef);
  } catch (sdkErr) {
    console.warn("[Storage] Firebase SDK getBlob notice, trying direct fetch:", sdkErr);
    const res = await fetch(pathOrUrl);
    if (!res.ok) throw new Error(`HTTP fetch failed with status ${res.status}`);
    return await res.blob();
  }
}