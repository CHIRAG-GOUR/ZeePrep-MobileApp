"use strict";

// Study material (study_resources). Students never read the collection directly: they call
// getMyStudyResources, which applies the ONE visibility rule below for app and website alike.
const admin = require("firebase-admin");
const { normalizeGrade } = require("../shared/report-engine");
const { sameSchool, schoolOf } = require("./schools");

const db = () => admin.firestore();
const STAFF = ["teacher", "admin", "superadmin"];
const norm = (v) => String(v == null ? "" : v).trim().toLowerCase();
const isAll = (v) => !norm(v) || norm(v) === "all";
/** A resource field that targets one value only excludes a student who has a different value set. */
const mismatch = (resValue, studentValue) => !isAll(resValue) && !!norm(studentValue) && norm(resValue) !== norm(studentValue);
/** section may list several, e.g. "A, C". */
const sectionMismatch = (resValue, studentValue) => {
  const list = String(resValue == null ? "" : resValue).split(",").map(norm).filter(Boolean);
  return list.length > 0 && !list.includes("all") && !!norm(studentValue) && !list.includes(norm(studentValue));
};

function resourceVisibleTo(res, student) {
  if (!res || !student) return false;
  if (norm(res.status) === "archived") return false;
  const grade = res.grade != null && res.grade !== "" ? res.grade : res.classId;
  if (norm(grade) !== "all") {
    const sg = normalizeGrade(student.grade);
    if (!sg || !grade || normalizeGrade(grade) !== sg) return false;
  }
  if (sectionMismatch(res.section, student.section)) return false;
  if (mismatch(res.board, student.board)) return false;
  if (["11", "12"].includes(normalizeGrade(student.grade)) && mismatch(res.stream, student.stream)) return false;
  if (!sameSchool(res, student)) return false;
  return true;
}

const iso = (v) => {
  if (!v) return "";
  if (typeof v.toDate === "function") return v.toDate().toISOString();
  if (typeof v === "string") return v;
  if (v._seconds != null) return new Date(v._seconds * 1000).toISOString();
  return "";
};

/** One shape for both clients, whichever client wrote the document. */
function toClient(id, r, includeStaffFields) {
  const out = {
    id,
    title: r.title || r.name || "Untitled material",
    description: r.description || "",
    url: r.url || r.fileUrl || r.downloadURL || r.downloadUrl || r.videoUrl || r.externalUrl || "",
    type: r.type || r.resourceType || r.format || "",
    mimeType: r.mimeType || "",
    fileName: r.fileName || "",
    fileSize: Number(r.fileSize) || 0,
    subject: r.subject || r.subjectName || "General",
    topic: r.topic || r.chapter || "",
    chapter: r.chapter || "",
    grade: String(r.grade || r.classId || ""),
    section: r.section || "",
    board: r.board || "",
    stream: r.stream || "",
    status: r.status || "active",
    uploadedByName: r.uploadedByName || r.uploaderName || "",
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
  };
  if (includeStaffFields) {
    out.storagePath = r.storagePath || "";
    out.uploadedBy = r.uploadedBy || "";
    out.schoolId = r.schoolId || r.institutionId || "";
  }
  return out;
}

// Students of a school all read the same catalogue, so each server instance keeps it for a minute:
// thousands of students opening the library cost one query per school per instance per minute.
// New material therefore reaches students within about a minute.
const CATALOGUE_TTL_MS = 60 * 1000;
const catalogues = new Map(); // schoolId -> { at, docs } | { loading }

async function studentCatalogue(schoolId) {
  const hit = catalogues.get(schoolId);
  if (hit && hit.docs && Date.now() - hit.at < CATALOGUE_TTL_MS) return hit.docs;
  if (hit && hit.loading) return hit.loading;
  const loading = db().collection("study_resources").where("schoolId", "==", schoolId).get()
    .then((snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      if (catalogues.size >= 200) catalogues.delete(catalogues.keys().next().value);
      catalogues.set(schoolId, { at: Date.now(), docs });
      return docs;
    })
    .catch((err) => { catalogues.delete(schoolId); throw err; });
  catalogues.set(schoolId, { loading });
  return loading;
}

async function getMyStudyResources(caller) {
  const role = caller.role;
  const staff = STAFF.includes(role);
  let docs;
  if (staff) {
    // Staff see their edits immediately, so no cache here.
    let q = db().collection("study_resources");
    if (role === "teacher") q = q.where("uploadedBy", "==", caller.uid);
    else if (role === "admin") q = q.where("schoolId", "==", schoolOf(caller.profile));
    docs = (await q.get()).docs.map((d) => ({ id: d.id, data: d.data() }));
  } else {
    // shortcut: a school's whole catalogue in memory; switch to per-grade queries past ~20k items per school.
    docs = await studentCatalogue(schoolOf(caller.profile));
  }
  const list = docs
    .filter((d) => staff || resourceVisibleTo(d.data, caller.profile))
    .map((d) => toClient(d.id, d.data, staff));
  list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return { resources: list };
}

/** Deletes a stored file once no study_resources document points at it any more. */
async function cleanupStoragePath(storagePath) {
  if (!storagePath || !String(storagePath).startsWith("study_resources/")) return false;
  const users = await db().collection("study_resources").where("storagePath", "==", storagePath).limit(1).get();
  if (!users.empty) return false;
  await admin.storage().bucket().file(storagePath).delete({ ignoreNotFound: true });
  return true;
}

/** New-material push, at most one per teacher every 10 minutes so a batch upload sends one message. */
async function notifyNewResource(resourceId, res, sendToUsers) {
  if (!res || norm(res.status) === "archived") return 0;
  const gateRef = db().collection("pushThrottle").doc(`resources_${res.uploadedBy || "unknown"}`);
  const now = Date.now();
  const allowed = await db().runTransaction(async (tx) => {
    const gate = await tx.get(gateRef);
    if (gate.exists && now - Number(gate.get("lastSentMs") || 0) < 10 * 60 * 1000) return false;
    tx.set(gateRef, { lastSentMs: now });
    return true;
  });
  if (!allowed) return 0;
  const students = await studentAudience(schoolOf(res));
  const uids = students.docs
    .filter((d) => { const s = d.data(); return (!s.status || s.status === "active") && resourceVisibleTo(res, s); })
    .map((d) => d.id);
  const who = res.uploadedByName || res.uploaderName || "Your teacher";
  return sendToUsers(uids, "New study material", `${who} shared "${res.title || "new material"}".`, { type: "resource", resourceId });
}

/** Active students with only the fields targeting needs (keeps memory low at tens of thousands). */
async function studentAudience(schoolId) {
  // shortcut: one scan of the school per notification; move to per-grade queries past ~100k students.
  return db().collection("users").where("role", "==", "student").where("schoolId", "==", schoolId)
    .select("grade", "section", "board", "stream", "schoolId", "status").get();
}

/** One-off superadmin migration: copies the legacy `resources` collection into study_resources. */
async function migrateLegacyResources() {
  const legacy = await db().collection("resources").get();
  let copied = 0;
  let skipped = 0;
  for (const d of legacy.docs) {
    const target = db().collection("study_resources").doc(d.id);
    if ((await target.get()).exists) { skipped++; continue; }
    const r = d.data();
    const topic = r.topicId ? await db().collection("topics").doc(String(r.topicId)).get() : null;
    const t = topic && topic.exists ? topic.data() : {};
    await target.set({
      ...r,
      title: r.title || "Untitled material",
      url: r.url || "",
      type: r.type || "",
      topic: r.topic || t.name || "",
      grade: String(r.grade || t.grade || ""),
      section: r.section || "All",
      status: r.status || "active",
      migratedFrom: "resources",
    });
    copied++;
  }
  // Before 2026-12-15 the mobile app hard-coded section "A"; those uploads were meant for the whole class.
  const fixed = await db().collection("study_resources").where("section", "==", "A").get();
  let sectionFixed = 0;
  for (const d of fixed.docs) {
    const appUpload = d.get("uploadedByName") !== undefined && typeof d.get("createdAt") === "string";
    if (appUpload && d.get("createdAt") < "2026-12-15") {
      await d.ref.update({ section: "All" });
      sectionFixed++;
    }
  }
  return { legacy: legacy.size, copied, skipped, sectionFixed };
}

module.exports = {
  studentAudience,
  resourceVisibleTo,
  toClient,
  getMyStudyResources,
  cleanupStoragePath,
  notifyNewResource,
  migrateLegacyResources,
};
