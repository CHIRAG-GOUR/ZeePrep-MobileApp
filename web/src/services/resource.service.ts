import { storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { setDocument, COLLECTIONS } from "@/lib/firestore";
import { Timestamp } from "firebase/firestore";
import { safeAsync } from "@/lib/errors";
import type { ResourceType } from "@/types";

export interface StudyResource {
  id: string;
  topicId: string;
  type: ResourceType;
  title: string;
  url: string;
  uploadedBy: string;
  createdAt: Timestamp;
}

export async function uploadResourceFile(
  file: File,
  topicId: string,
  onProgress?: (progress: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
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
}): Promise<StudyResource> {
  return safeAsync(async () => {
    const id = `res_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const resource: StudyResource = {
      id,
      ...data,
      createdAt: Timestamp.now(),
    };

    await setDocument("resources", id, resource);
    return resource;
  }, { action: "createResource", topicId: data.topicId });
}
