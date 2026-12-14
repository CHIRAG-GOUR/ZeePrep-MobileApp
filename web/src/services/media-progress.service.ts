import { setDocument, getDocument, COLLECTIONS, mySchoolId } from "@/lib/firestore";
import { Timestamp } from "firebase/firestore";

export interface MediaPlaybackProgress {
  id: string; // `${studentId}_${resourceId}`
  studentId: string;
  resourceId: string;
  lastWatchedSecs: number;
  totalDurationSecs: number;
  watchPct: number;
  completed: boolean;
  replayCount: number;
  speedUsed: number;
  updatedAt: Timestamp;
}

export interface MediaBookmarkNote {
  id: string;
  studentId: string;
  resourceId: string;
  timestampSecs: number;
  noteText: string;
  createdAt: Timestamp;
}

/**
 * Media Playback & Resume Service (Phase 2.5)
 * Remembers exact playback position for students across device restarts & tab reloads.
 */
export async function saveMediaProgress(params: {
  studentId: string;
  resourceId: string;
  lastWatchedSecs: number;
  totalDurationSecs: number;
  speedUsed?: number;
}): Promise<void> {
  if (!params.studentId || !params.resourceId) return;

  const id = `${params.studentId}_${params.resourceId}`;
  const total = Math.max(1, params.totalDurationSecs);
  const watchPct = Math.min(100, Math.round((params.lastWatchedSecs / total) * 100));
  const completed = watchPct >= 90;

  try {
    await setDocument(
      COLLECTIONS.STUDY_TIME_LOGS,
      id,
      {
        id,
        studentId: params.studentId,
        resourceId: params.resourceId,
        lastWatchedSecs: Math.round(params.lastWatchedSecs),
        totalDurationSecs: Math.round(total),
        watchPct,
        completed,
        speedUsed: params.speedUsed || 1,
        schoolId: mySchoolId(),
        updatedAt: Timestamp.now(),
      }
    );
  } catch (err) {
    console.warn("[MediaProgress] Failed to save progress:", err);
  }
}

export async function getMediaProgress(
  studentId: string,
  resourceId: string
): Promise<MediaPlaybackProgress | null> {
  if (!studentId || !resourceId) return null;
  const id = `${studentId}_${resourceId}`;
  try {
    return await getDocument<MediaPlaybackProgress>(COLLECTIONS.STUDY_TIME_LOGS, id);
  } catch {
    return null;
  }
}
