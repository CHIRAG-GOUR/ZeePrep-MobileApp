import { NotificationItem, UserRole } from "@/types";
import { setDocument, queryDocuments, updateDocument, COLLECTIONS, where } from "@/lib/firestore";
import { Timestamp } from "firebase/firestore";
import { generateId } from "@/lib/utils";

export async function createNotification(params: {
  recipientId: string;
  recipientRole: UserRole;
  title: string;
  message: string;
  type: NotificationItem["type"];
  link?: string;
}): Promise<void> {
  const id = generateId();
  const notification: NotificationItem = {
    id,
    recipientId: params.recipientId,
    recipientRole: params.recipientRole,
    title: params.title,
    message: params.message,
    type: params.type,
    link: params.link,
    isRead: false,
    createdAt: Timestamp.now(),
  };

  await setDocument(COLLECTIONS.NOTIFICATIONS, id, notification);
}

export async function getUserNotifications(userId: string): Promise<NotificationItem[]> {
  try {
    const list = await queryDocuments<NotificationItem>(COLLECTIONS.NOTIFICATIONS, [
      where("recipientId", "==", userId),
    ]);
    return list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (err) {
    console.warn("[Notifications] Failed to load notifications:", err);
    return [];
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  await updateDocument(COLLECTIONS.NOTIFICATIONS, notificationId, {
    isRead: true,
  });
}
