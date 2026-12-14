"use strict";

/**
 * Keeps exam servers warm only around scheduled exam windows, so the first minute of an exam
 * doesn't wait on cold starts, and nothing idles (and costs money) the rest of the time.
 *
 * Every few minutes: find live exams whose window is within LEAD_MS of now, estimate how many
 * students can sit them, and set the Cloud Run service-level minimum instance count of the
 * exam-start/submit services to match. Outside windows it goes back to 0.
 */

const admin = require("firebase-admin");
const { applicationDefault } = require("firebase-admin/app");
const { normalizeGrade } = require("../shared/report-engine");
const { OPEN_EXAM_STATUSES, toMillis } = require("./exam-lifecycle");

const LEAD_MS = 15 * 60 * 1000;
const STUDENTS_PER_INSTANCE = 400; // 80 concurrent requests each, starts spread over a few seconds
const MAX_WARM = 20;
const SERVICES = ["examstart", "examsubmit"];

/** Exams whose [start - lead, end + lead] contains now. Exams with no start time are always open, so they don't count. */
function examsNearNow(exams, nowMs) {
  return exams.filter((e) => {
    const start = toMillis(e.startTime);
    if (!Number.isFinite(start) || e.isArchived) return false;
    const endRaw = toMillis(e.endTime);
    const end = Number.isFinite(endRaw) ? endRaw : start + Number(e.durationMinutes || e.duration || 60) * 60000;
    return nowMs >= start - LEAD_MS && nowMs <= end + LEAD_MS;
  });
}

function instancesFor(students) {
  return students > 0 ? Math.min(MAX_WARM, Math.ceil(students / STUDENTS_PER_INSTANCE)) : 0;
}

async function wantedInstances(nowMs) {
  const db = admin.firestore();
  const snap = await db.collection("exams").where("status", "in", [...OPEN_EXAM_STATUSES]).select("startTime", "endTime", "durationMinutes", "duration", "grade", "schoolId", "isArchived").get();
  const near = examsNearNow(snap.docs.map((d) => d.data()), nowMs);
  // One count per (school, class): two exams for the same class share the same students.
  const groups = new Set(near.map((e) => `${e.schoolId || ""}|${normalizeGrade(e.grade)}`));
  let students = 0;
  for (const g of groups) {
    const [schoolId, grade] = g.split("|");
    let q = db.collection("users").where("role", "==", "student");
    if (schoolId) q = q.where("schoolId", "==", schoolId);
    if (grade) q = q.where("grade", "==", grade);
    students += (await q.count().get()).data().count;
  }
  return { exams: near.length, students, instances: instancesFor(students) };
}

async function setMinInstances(service, count) {
  const project = process.env.GCLOUD_PROJECT || admin.app().options.projectId;
  const url = `https://run.googleapis.com/v2/projects/${project}/locations/us-central1/services/${service}`;
  const { access_token: token } = await applicationDefault().getAccessToken();
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const current = await fetch(url, { headers });
  if (!current.ok) throw new Error(`${service}: GET ${current.status} ${await current.text()}`);
  const now = ((await current.json()).scaling || {}).minInstanceCount || 0;
  if (now === count) return false;
  const res = await fetch(`${url}?updateMask=scaling.minInstanceCount`, { method: "PATCH", headers, body: JSON.stringify({ scaling: { minInstanceCount: count } }) });
  if (!res.ok) throw new Error(`${service}: PATCH ${res.status} ${await res.text()}`);
  return true;
}

async function warmExamServers(nowMs = Date.now()) {
  const want = await wantedInstances(nowMs);
  const changed = [];
  for (const s of SERVICES) {
    try {
      if (await setMinInstances(s, want.instances)) changed.push(s);
    } catch (err) {
      console.error("exam warm-up failed", String(err.message || err)); // next run retries
    }
  }
  if (changed.length) console.log("exam warm-up", JSON.stringify({ ...want, changed }));
  return { ...want, changed };
}

module.exports = { warmExamServers, examsNearNow, instancesFor };
