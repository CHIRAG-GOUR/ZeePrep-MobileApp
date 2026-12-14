// Push notifications via Firebase Cloud Messaging. Device tokens live in pushTokens/{uid}
// (written by the app, src/services/push.ts); only this server code reads them.
const admin = require("firebase-admin");
const { normalizeGrade } = require("../shared/report-engine");
const { sameSchool, schoolOf } = require("./schools");

const db = () => admin.firestore();
const LIVE = ["published", "active"];

/** Same visibility rule as the app's getStudentExams (src/services/firestore.ts). */
function examVisibleTo(exam, student) {
  if (!LIVE.includes(String(exam.status || "").toLowerCase()) || exam.isArchived) return false;
  if (!sameSchool(exam, student)) return false;
  const g = normalizeGrade(student.grade);
  if (g && (!exam.grade || normalizeGrade(exam.grade) !== g)) return false;
  const eq = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  if (student.section && exam.section && !eq(student.section, exam.section)) return false;
  if (student.stream && exam.stream && !eq(student.stream, exam.stream)) return false;
  return true;
}

/** True when an exam write makes it newly visible to students (draft -> published, or created published). */
function becameLive(before, after) {
  if (!after) return false;
  const live = (e) => !!e && LIVE.includes(String(e.status || "").toLowerCase()) && !e.isArchived;
  return live(after) && !live(before);
}

async function sendToUsers(uids, title, body, data = {}) {
  const ids = [...new Set(uids.filter(Boolean))];
  if (ids.length === 0) return 0;
  const refs = ids.map((id) => db().collection("pushTokens").doc(id));
  const snaps = [];
  for (let i = 0; i < refs.length; i += 300) snaps.push(...(await db().getAll(...refs.slice(i, i + 300))));
  const owners = snaps.filter((s) => s.exists && s.get("token"));
  let sent = 0;
  for (let i = 0; i < owners.length; i += 500) {
    const batch = owners.slice(i, i + 500);
    const res = await admin.messaging().sendEachForMulticast({
      tokens: batch.map((s) => s.get("token")),
      notification: { title, body },
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
      android: { priority: "high", notification: { channelId: "default" } },
    });
    sent += res.successCount;
    // Drop tokens FCM says are dead (app uninstalled, data cleared).
    await Promise.all(res.responses.map((r, j) => {
      const code = r.error && r.error.code;
      return code === "messaging/registration-token-not-registered" || code === "messaging/invalid-argument"
        ? batch[j].ref.delete().catch(() => {})
        : null;
    }));
  }
  return sent;
}

async function notifyReportReady(reportId, report) {
  if (!report || !report.studentId) return 0;
  const pct = Number.isFinite(Number(report.percentage)) ? ` You scored ${Math.round(Number(report.percentage))}%.` : "";
  return sendToUsers([report.studentId], "Your result is ready", `${report.examTitle || "Your test"}.${pct}`, {
    type: "report", reportId,
  });
}

async function notifyExamPublished(examId, exam) {
  // shortcut: one scan of the school per published exam; move to per-grade queries past ~100k students.
  const students = await db().collection("users").where("role", "==", "student").where("schoolId", "==", schoolOf(exam))
    .select("grade", "section", "stream", "schoolId", "status").get();
  const uids = students.docs
    .filter((d) => { const s = d.data(); return (!s.status || s.status === "active") && examVisibleTo(exam, s); })
    .map((d) => d.id);
  return sendToUsers(uids, "New test available", `${exam.title || "A new test"} is ready for you.`, { type: "exam", examId });
}

/** A phone's token belongs to whoever signed in last: remove it from any other account. */
async function dedupeToken(uid, token) {
  if (!token) return;
  const dupes = await db().collection("pushTokens").where("token", "==", token).get();
  await Promise.all(dupes.docs.filter((d) => d.id !== uid).map((d) => d.ref.delete()));
}

module.exports = { examVisibleTo, becameLive, sendToUsers, notifyReportReady, notifyExamPublished, dedupeToken };
