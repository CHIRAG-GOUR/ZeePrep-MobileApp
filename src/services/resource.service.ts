import * as SecureStore from "expo-secure-store";
import { Directory, File, Paths } from "expo-file-system";
import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { Platform } from "react-native";
import { db, functions, storage } from "../lib/firebase";
import type { User } from "../types";

// Small JSON files in the app's document folder (SecureStore caps values at ~2 KB).
function readJson<T>(name: string, fallback: T): T {
  try {
    if (Platform.OS === "web") {
      const v = localStorage.getItem(name);
      return v ? JSON.parse(v) : fallback;
    }
    const f = new File(Paths.document, name);
    return f.exists ? JSON.parse(f.textSync()) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(name: string, value: unknown): void {
  try {
    if (Platform.OS === "web") {
      localStorage.setItem(name, JSON.stringify(value));
      return;
    }
    const f = new File(Paths.document, name);
    if (!f.exists) f.create();
    f.write(JSON.stringify(value));
  } catch (e) {
    console.warn("[resources] could not save", name, e);
  }
}

export type ResourceTypeFormat =
  | "pdf"
  | "word"
  | "excel"
  | "image"
  | "video"
  | "audio"
  | "text"
  | "link";

export interface NormalizedResource {
  id: string;
  title: string;
  description: string;
  url: string;
  storagePath: string;
  format: ResourceTypeFormat;
  rawType: string;
  displayType: string;
  mimeType: string;
  subject: string;
  grade: string;
  section: string;
  stream?: string;
  topic: string;
  chapter: string;
  board: string;
  academicSession: string;
  uploadedBy: string;
  uploadedByName: string;
  fileName: string;
  fileSize: number;
  status: string;
  createdAt: string;
  isValidUrl: boolean;
  errorMessage?: string;
  thumbnailUrl?: string | null;
}

export function extractYouTubeThumbnail(url: string): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  if (match && match[2] && match[2].length === 11) {
    return `https://img.youtube.com/vi/${match[2]}/hqdefault.jpg`;
  }
  return null;
}

export function getThumbnailForResource(res: { url?: string; format?: string; rawType?: string }): string | null {
  if (!res || !res.url) return null;
  const ytThumb = extractYouTubeThumbnail(res.url);
  if (ytThumb) return ytThumb;
  if (res.format === "image" || res.url.match(/\.(png|jpg|jpeg|webp|gif)($|\?)/i)) {
    return res.url;
  }
  return null;
}

/**
 * Auto-detects resource format from file name, URL or MIME type
 */
export function autoDetectFileFormat(fileNameOrUrl: string, mimeType: string = ""): { format: ResourceTypeFormat; displayType: string } {
  const str = (fileNameOrUrl || "").toLowerCase();
  const mime = (mimeType || "").toLowerCase();

  if (mime.includes("pdf") || str.includes(".pdf")) {
    return { format: "pdf", displayType: "PDF DOCUMENT" };
  }
  if (
    mime.includes("word") ||
    mime.includes("officedocument.wordprocessingml") ||
    str.match(/\.(docx|doc)($|\?)/)
  ) {
    return { format: "word", displayType: "WORD DOC" };
  }
  if (
    mime.includes("excel") ||
    mime.includes("spreadsheet") ||
    mime.includes("csv") ||
    str.match(/\.(xlsx|xls|csv)($|\?)/)
  ) {
    return { format: "excel", displayType: "EXCEL WORKSHEET" };
  }
  if (
    mime.includes("video") ||
    str.match(/\.(mp4|mov|webm|avi|m4v)($|\?)/) ||
    str.includes("youtube.com") ||
    str.includes("youtu.be")
  ) {
    return { format: "video", displayType: "VIDEO LECTURE" };
  }
  if (
    mime.includes("audio") ||
    str.match(/\.(mp3|wav|m4a|aac|ogg)($|\?)/)
  ) {
    return { format: "audio", displayType: "AUDIO LECTURE" };
  }
  if (
    mime.includes("image") ||
    str.match(/\.(png|jpg|jpeg|webp|gif|svg)($|\?)/)
  ) {
    return { format: "image", displayType: "IMAGE / DIAGRAM" };
  }
  if (
    mime.includes("text") ||
    mime.includes("json") ||
    str.match(/\.(txt|md|json|log)($|\?)/)
  ) {
    return { format: "text", displayType: "TEXT / NOTES" };
  }

  return { format: "link", displayType: "WEB LINK" };
}

/**
 * Normalizes raw Firestore resource document schemas used across web and mobile apps.
 */
export function normalizeResource(rawRes: any): NormalizedResource {
  const id = rawRes.id || `res-${Date.now()}`;
  const title = rawRes.title || rawRes.name || "Untitled Resource";
  const description = rawRes.description || "";
  const subject = rawRes.subject || "General";
  const grade = rawRes.grade || rawRes.classId || "";
  const section = rawRes.section || rawRes.sectionId || "";
  const stream = rawRes.stream || "";
  const topic = rawRes.topic || rawRes.chapter || "";
  const chapter = rawRes.chapter || "";
  const board = rawRes.board || "";
  const academicSession = rawRes.academicSession || "";
  const uploadedBy = rawRes.uploadedBy || "";
  const createdAt = rawRes.createdAt || "";

  // Extract storage path if available
  const storagePath = rawRes.storagePath || rawRes.filePath || rawRes.path || "";

  // Extract raw URL from potential Firebase schema variations
  let url = rawRes.url || rawRes.downloadURL || rawRes.downloadUrl || rawRes.fileUrl || rawRes.storageUrl || rawRes.externalUrl || "";
  let isValidUrl = true;
  let errorMessage: string | undefined = undefined;

  // Check for invalid web-only protocols
  if (!url && !storagePath) {
    isValidUrl = false;
    errorMessage = "This resource record has no valid URL or storage path.";
  } else if (url && (url.startsWith("idb://") || url.startsWith("blob://") || url.includes("localhost:"))) {
    isValidUrl = false;
    errorMessage = "This resource record contains a web-only local URL (IndexedDB/Blob) and cannot be loaded on mobile. Please re-upload via Firebase Storage.";
  }

  // Detect file format and MIME type
  const rawType = (rawRes.type || rawRes.format || rawRes.resourceType || rawRes.fileType || rawRes.mimeType || "").toLowerCase();
  const mimeType = rawRes.mimeType || "";
  const detected = autoDetectFileFormat(rawRes.fileName || url || title || storagePath, mimeType || rawType);
  const thumbnailUrl = rawRes.thumbnailUrl || getThumbnailForResource({ url, format: detected.format, rawType });

  return {
    id,
    title,
    description,
    url,
    storagePath,
    format: detected.format,
    rawType,
    displayType: detected.displayType,
    mimeType,
    subject,
    grade,
    section,
    stream,
    topic,
    chapter,
    board,
    academicSession,
    uploadedBy,
    uploadedByName: rawRes.uploadedByName || rawRes.uploaderName || "",
    fileName: rawRes.fileName || "",
    fileSize: Number(rawRes.fileSize) || 0,
    status: rawRes.status || "active",
    createdAt,
    isValidUrl,
    errorMessage,
    thumbnailUrl,
  };
}

/**
 * Fixes Firebase Storage download URLs whose object path has unencoded slashes (HTTP 400).
 * Students have no Storage SDK access, so the download link is the only way to the file.
 */
export function resolveResourceUrl(resource: NormalizedResource): string {
  const rawUrl = resource.url;
  if (!rawUrl) return "";
  if (rawUrl.includes("firebasestorage.googleapis.com/v0/b/") && rawUrl.includes("/o/")) {
    const [baseUrl, objectAndQuery = ""] = rawUrl.split("/o/");
    const q = objectAndQuery.indexOf("?");
    const objectPath = q !== -1 ? objectAndQuery.substring(0, q) : objectAndQuery;
    const queryString = q !== -1 ? objectAndQuery.substring(q) : "?alt=media";
    if (objectPath.includes("/") && !objectPath.includes("%2F")) {
      return `${baseUrl}/o/${objectPath.split("/").map(encodeURIComponent).join("%2F")}${queryString}`;
    }
  }
  return rawUrl;
}

/**
 * Study material this user may see. The server applies the one visibility rule (class, section,
 * board, stream, school, archived) for students; teachers get their own uploads, admins everything.
 * Falls back to this user's last good list when offline.
 */
export async function getResourcesForUser(user: User | null): Promise<NormalizedResource[]> {
  if (!user) return [];
  const cacheName = `resources_${user.uid}.json`;
  if (Platform.OS !== "web") SecureStore.deleteItemAsync("zeeprep_cached_resources").catch(() => {}); // old shared cache
  try {
    const call = httpsCallable<unknown, { resources: any[] }>(functions, "getMyStudyResources", { timeout: 30000 });
    const { data } = await call({});
    const list = (data.resources || []).map(normalizeResource);
    writeJson(cacheName, list);
    return list;
  } catch (error) {
    console.warn("[resources] using saved list:", error);
    return readJson<NormalizedResource[]>(cacheName, []);
  }
}

export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
}

/**
 * Uploads one file to the uploader's own folder (storage rules require it), reporting 0..1 progress.
 * Throws on failure so nothing gets published without its file.
 */
export async function uploadResourceFile(
  uid: string,
  file: PickedFile,
  onProgress?: (fraction: number) => void
): Promise<{ storagePath: string; downloadUrl: string }> {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(`"${file.name}" is larger than 500 MB.`);
  const clean = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `study_resources/${uid}/${Date.now()}_${clean}`;
  const blob = await (await fetch(file.uri)).blob();
  // Chunked upload: the SDK retries dropped chunks instead of restarting the whole file.
  const task = uploadBytesResumable(ref(storage, storagePath), blob, file.mimeType ? { contentType: file.mimeType } : undefined);
  await new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      (snap) => onProgress?.(snap.totalBytes ? snap.bytesTransferred / snap.totalBytes : 0),
      reject,
      () => resolve()
    );
  });
  return { storagePath, downloadUrl: await getDownloadURL(task.snapshot.ref) };
}

export async function updateStudyResource(id: string, patch: Record<string, unknown>): Promise<void> {
  await updateDoc(doc(db, "study_resources", id), { ...patch, updatedAt: new Date().toISOString() });
}

/** The server deletes the stored file once no other item uses it. */
export async function deleteStudyResource(id: string): Promise<void> {
  await deleteDoc(doc(db, "study_resources", id));
}

// ─── Student progress: viewed / done / video position (kept on this phone) ───
export type ResourceProgress = Record<string, { viewedAt?: string; done?: boolean; position?: number }>;

export function getResourceProgress(uid: string): ResourceProgress {
  return readJson<ResourceProgress>(`resource_progress_${uid}.json`, {});
}

export function saveResourceProgress(uid: string, id: string, patch: ResourceProgress[string]): void {
  const all = getResourceProgress(uid);
  all[id] = { ...all[id], ...patch };
  writeJson(`resource_progress_${uid}.json`, all);
}

/** "New" = shared in the last 7 days and not opened yet. */
export function isNewResource(res: NormalizedResource, progress: ResourceProgress): boolean {
  const t = new Date(res.createdAt).getTime();
  return !progress[res.id]?.viewedAt && Number.isFinite(t) && Date.now() - t < 7 * 24 * 60 * 60 * 1000;
}

/** Same study_time_logs record the website writes (web/src/services/resources.service.ts). */
export async function logStudyTime(user: User | null, res: NormalizedResource, seconds: number): Promise<void> {
  if (!user || user.role !== "student" || seconds < 5) return;
  try {
    const logRef = doc(collection(db, "study_time_logs"));
    await setDoc(logRef, {
      id: logRef.id,
      studentId: user.uid,
      resourceId: res.id,
      resourceTitle: res.title,
      grade: String(user.grade || res.grade || ""),
      schoolId: user.schoolId || "",
      timeSpentSeconds: Math.round(seconds),
      lastViewedAt: serverTimestamp(),
    });
  } catch (e) {
    console.warn("[resources] study time not saved:", e);
  }
}

// ─── Offline copies ───
export interface OfflineEntry {
  fileUri: string;
  contentUri: string;
  size: number;
  savedAt: string;
  resource: NormalizedResource;
}

const offlineIndexName = (uid: string) => `offline_${uid}.json`;

export function getOfflineIndex(uid: string): Record<string, OfflineEntry> {
  if (Platform.OS === "web") return {};
  const index = readJson<Record<string, OfflineEntry>>(offlineIndexName(uid), {});
  // Drop entries whose file was cleared by the system.
  for (const [id, e] of Object.entries(index)) if (!new File(e.fileUri).exists) delete index[id];
  return index;
}

export function canSaveOffline(res: NormalizedResource): boolean {
  return Platform.OS !== "web" && !!res.url && res.format !== "link" && !/youtube\.com|youtu\.be/i.test(res.url);
}

export async function saveForOffline(
  uid: string,
  res: NormalizedResource,
  onProgress?: (fraction: number) => void
): Promise<OfflineEntry> {
  if (!canSaveOffline(res)) throw new Error("Only uploaded files can be saved for offline use.");
  const dir = new Directory(Paths.document, "offline");
  if (!dir.exists) dir.create({ intermediates: true });
  const ext = (res.fileName.match(/\.[a-z0-9]{1,5}$/i) || decodeURIComponent(res.url.split("?")[0]).match(/\.[a-z0-9]{1,5}$/i) || [""])[0];
  const dest = new File(dir, `${uid}_${res.id.replace(/[^a-zA-Z0-9_-]/g, "_")}${ext}`);
  if (dest.exists) dest.delete();
  const task = File.createDownloadTask(resolveResourceUrl(res), dest, {
    onProgress: ({ bytesWritten, totalBytes }) => onProgress?.(totalBytes > 0 ? bytesWritten / totalBytes : 0),
  });
  const file = await task.downloadAsync();
  if (!file) throw new Error("Download was interrupted.");
  const entry: OfflineEntry = {
    fileUri: file.uri,
    contentUri: file.contentUri,
    size: file.size || 0,
    savedAt: new Date().toISOString(),
    resource: res,
  };
  const index = getOfflineIndex(uid);
  index[res.id] = entry;
  writeJson(offlineIndexName(uid), index);
  return entry;
}

export function removeOffline(uid: string, id: string): void {
  const index = getOfflineIndex(uid);
  const e = index[id];
  if (e) {
    try { new File(e.fileUri).delete(); } catch { /* already gone */ }
    delete index[id];
    writeJson(offlineIndexName(uid), index);
  }
}

// The list screen hands the tapped item to the viewer, saving a second server round trip.
const opened = new Map<string, NormalizedResource>();
export const setOpenedResource = (res: NormalizedResource) => opened.set(res.id, res);
export const getOpenedResource = (id: string) => opened.get(id);
