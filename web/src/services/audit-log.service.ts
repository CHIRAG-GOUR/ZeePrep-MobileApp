import { setDocument, queryDocuments, COLLECTIONS, orderBy, limit as limitQuery } from "@/lib/firestore";
import { generateId } from "@/lib/utils";
import { Timestamp } from "firebase/firestore";
import type { AuditLogItem, UserRole } from "@/types";

export interface LogActionParams {
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  target: string;
  metadata?: Record<string, unknown>;
  sessionId?: string;
}

/**
 * Centralized Audit Logging Engine
 * Writes structured system events to the 'auditLogs' collection in Firestore.
 */
export async function logAuditEvent({
  userId,
  userName,
  userRole,
  action,
  target,
  metadata = {},
  sessionId = "2026-27",
}: LogActionParams): Promise<string> {
  const id = generateId();
  const logItem: AuditLogItem = {
    id,
    userId: userId || "system",
    userName: userName || "System Event",
    userRole: userRole || "admin",
    action,
    target,
    metadata,
    sessionId,
    timestamp: Timestamp.now(),
  };

  try {
    await setDocument(COLLECTIONS.AUDIT_LOGS, id, logItem);
  } catch (err) {
    console.warn("[AuditLog] Failed to persist log event:", err);
  }

  return id;
}

/**
 * Fetches recent audit logs for display in the Audit Log Viewer.
 */
export async function getRecentAuditLogs(maxLogs: number = 50): Promise<AuditLogItem[]> {
  try {
    const docs = await queryDocuments<AuditLogItem>(COLLECTIONS.AUDIT_LOGS, [
      orderBy("timestamp", "desc"),
      limitQuery(maxLogs),
    ]);
    return docs || [];
  } catch {
    return [];
  }
}
