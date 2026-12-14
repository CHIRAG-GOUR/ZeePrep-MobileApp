import { collection, query, where, getDocs, writeBatch, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COLLECTIONS, inMySchool } from "@/lib/firestore";

export interface PromotionResult {
  promotedCount: number;
  fromClass: string;
  toClass: string;
  fromSession: string;
  toSession: string;
}

/**
 * Super Admin Batch Session Promotion Engine.
 * Promotes all students in a target class section (e.g., Class 9-A to Class 10-A) to the new academic session in 1 click.
 */
export async function promoteClassBatch(
  schoolId: string,
  currentClass: string,
  targetClass: string,
  currentSession: string,
  newSession: string,
  section: string = "all"
): Promise<PromotionResult> {
  console.log(`[BatchPromoter] Promoting students from Class ${currentClass} (${currentSession}) to Class ${targetClass} (${newSession}) for school: ${schoolId}`);

  const usersRef = collection(db, COLLECTIONS.USERS);

  const constraints = [
    where("role", "==", "student"),
    where("className", "==", currentClass),
    ...inMySchool(),
  ];

  if (section !== "all") {
    constraints.push(where("section", "==", section));
  }

  const q = query(usersRef, ...constraints);
  const snapshot = await getDocs(q);

  if (snapshot.empty) {
    console.warn("[BatchPromoter] No students found matching promotion criteria.");
    return {
      promotedCount: 0,
      fromClass: currentClass,
      toClass: targetClass,
      fromSession: currentSession,
      toSession: newSession,
    };
  }

  const batch = writeBatch(db);
  let promotedCount = 0;

  snapshot.docs.forEach((docSnap) => {
    batch.update(docSnap.ref, {
      className: targetClass,
      academicSession: newSession,
      updatedAt: Timestamp.now(),
      promotionHistory: [
        ...(docSnap.data().promotionHistory || []),
        {
          fromClass: currentClass,
          toClass: targetClass,
          fromSession: currentSession,
          toSession: newSession,
          promotedAt: new Date().toISOString(),
        },
      ],
    });
    promotedCount++;
  });

  await batch.commit();

  console.log(`[BatchPromoter] Successfully promoted ${promotedCount} students to Class ${targetClass} (${newSession}).`);

  return {
    promotedCount,
    fromClass: currentClass,
    toClass: targetClass,
    fromSession: currentSession,
    toSession: newSession,
  };
}
