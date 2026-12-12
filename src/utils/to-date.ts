/** Firestore Timestamp, ISO string or epoch ms -> Date (Invalid Date if unparseable). */
export const toDate = (v: any): Date => (v && typeof v.toDate === "function" ? v.toDate() : new Date(v));
