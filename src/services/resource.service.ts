import { storage, db } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { setDocument, COLLECTIONS } from "@/lib/firestore";
import { Timestamp } from "firebase/firestore";
import type { Resource, ResourceType } from "@/types";

export async function uploadResourceFile(
  file: File,
  topicId: string,
  onProgress?: (progress: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    // Generate a unique filename to prevent overwrites
    const uniqueFilename = `${Date.now()}_${file.name}`;
    const storageRef = ref(storage, `resources/${topicId}/${uniqueFilename}`);

    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        if (onProgress) onProgress(progress);
      },
      (error) => {
        console.error("Upload failed:", error);
        reject(error);
      },
      async () => {
        try {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(downloadURL);
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

export async function createResource(data: {
  topicId: string;
  type: ResourceType;
  title: string;
  url: string;
  uploadedBy: string;
}): Promise<Resource> {
  const resourceId = `res_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const resource: Resource = {
    resourceId,
    ...data,
    createdAt: Timestamp.now(),
  };

  await setDocument(COLLECTIONS.RESOURCES, resourceId, resource);
  return resource;
}
