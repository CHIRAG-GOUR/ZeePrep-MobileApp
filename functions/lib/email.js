"use strict";

/**
 * ZeePrep transactional email: one layout for every message, in the LMS palette.
 * Table-based markup with inline styles, because Gmail/Outlook ignore most <style> rules.
 */

const SITE = "https://zeeprep01.web.app";
const C = {
  indigo: "#4F46E5", // primary
  indigoDark: "#4338CA",
  indigoSoft: "#EEF2FF",
  ink: "#0F172A", // headings
  body: "#334155", // text
  muted: "#64748B",
  line: "#E2E8F0",
  page: "#F8FAFC",
  green: "#059669",
  greenSoft: "#ECFDF5",
  amber: "#B45309",
  amberSoft: "#FFFBEB",
};
const FONT = "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/**
 * @param {object} o
 * @param {string} o.heading
 * @param {string} [o.preheader]      inbox preview text
 * @param {string} [o.badge]          small label above the heading
 * @param {"indigo"|"green"|"amber"} [o.tone]
 * @param {string[]} [o.paragraphs]
 * @param {[string,string][]} [o.details]  label/value rows
 * @param {{label:string,url:string}} [o.cta]
 * @param {string} [o.note]           small print under the button
 */
function renderEmail(o) {
  const tone = { indigo: [C.indigo, C.indigoSoft], green: [C.green, C.greenSoft], amber: [C.amber, C.amberSoft] }[o.tone || "indigo"];
  const paragraphs = (o.paragraphs || [])
    .map((p) => `<p style="margin:0 0 14px;font:15px/1.6 ${FONT};color:${C.body}">${p}</p>`)
    .join("");
  const details = (o.details || []).length
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 22px;border:1px solid ${C.line};border-radius:10px;border-collapse:separate">
        ${o.details
          .map(
            ([k, v], i) => `<tr>
              <td style="padding:11px 16px;font:13px/1.4 ${FONT};color:${C.muted};width:38%;${i ? `border-top:1px solid ${C.line};` : ""}">${esc(k)}</td>
              <td style="padding:11px 16px;font:600 14px/1.4 ${FONT};color:${C.ink};${i ? `border-top:1px solid ${C.line};` : ""}">${esc(v)}</td>
            </tr>`
          )
          .join("")}
      </table>`
    : "";
  const cta = o.cta
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:4px 0 18px"><tr>
        <td style="border-radius:8px;background:${C.indigo}">
          <a href="${esc(o.cta.url)}" style="display:inline-block;padding:13px 26px;font:600 15px ${FONT};color:#FFFFFF;text-decoration:none;border-radius:8px">${esc(o.cta.label)}</a>
        </td></tr></table>
      <p style="margin:0 0 18px;font:12px/1.5 ${FONT};color:${C.muted}">Or open this link: <a href="${esc(o.cta.url)}" style="color:${C.indigo};word-break:break-all">${esc(o.cta.url)}</a></p>`
    : "";
  const badge = o.badge
    ? `<span style="display:inline-block;margin:0 0 12px;padding:4px 10px;border-radius:999px;background:${tone[1]};color:${tone[0]};font:700 11px ${FONT};letter-spacing:.06em;text-transform:uppercase">${esc(o.badge)}</span>`
    : "";
  const note = o.note ? `<p style="margin:0;font:13px/1.5 ${FONT};color:${C.muted}">${o.note}</p>` : "";

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(o.heading)}</title></head>
<body style="margin:0;padding:0;background:${C.page}">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader || o.heading)}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${C.page}"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px">
    <tr><td style="padding:0 4px 16px">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td style="width:34px;height:34px;border-radius:8px;background:${C.indigo};text-align:center;font:800 16px/34px ${FONT};color:#FFFFFF">Z</td>
        <td style="padding-left:10px;font:800 18px ${FONT};color:${C.ink}">ZeePrep</td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#FFFFFF;border:1px solid ${C.line};border-radius:14px;overflow:hidden">
      <div style="height:4px;background:${tone[0]};line-height:4px;font-size:0">&nbsp;</div>
      <div style="padding:30px 32px 28px">
        ${badge}
        <h1 style="margin:0 0 16px;font:700 22px/1.3 ${FONT};color:${C.ink}">${esc(o.heading)}</h1>
        ${paragraphs}${details}${cta}${note}
      </div>
    </td></tr>
    <tr><td style="padding:18px 8px;text-align:center;font:12px/1.6 ${FONT};color:${C.muted}">
      ZeePrep LMS &middot; <a href="${SITE}" style="color:${C.indigo};text-decoration:none">zeeprep01.web.app</a><br>
      You received this because of activity on your ZeePrep account.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

function textVersion(o) {
  const strip = (s) => String(s).replace(/<[^>]+>/g, "");
  return [
    o.heading,
    "",
    ...(o.paragraphs || []).map(strip),
    ...(o.details || []).map(([k, v]) => `${k}: ${v}`),
    o.cta ? `\n${o.cta.label}: ${o.cta.url}` : "",
    o.note ? `\n${strip(o.note)}` : "",
    "\n— ZeePrep LMS, " + SITE,
  ].join("\n");
}

const ROLE_LABEL = { student: "Student", teacher: "Teacher", admin: "Admin", superadmin: "Super Admin" };

/** Each template returns { subject, html, text } from plain data. */
const TEMPLATES = {
  invitation(d) {
    const role = ROLE_LABEL[d.role] || "Member";
    const o = {
      badge: "Invitation",
      heading: `You're invited to ZeePrep`,
      preheader: `${d.invitedByName || "Your school"} invited you to join ZeePrep as a ${role.toLowerCase()}.`,
      paragraphs: [
        `Hello ${esc(d.name || "there")},`,
        `${esc(d.invitedByName || "Your school")} has invited you to join <strong>${esc(d.schoolName || "ZeePrep")}</strong> on ZeePrep.`,
      ],
      details: [["Role", role], ["Email", d.email], ...(d.grade ? [["Class", String(d.grade)]] : []), ...(d.expiresOn ? [["Invitation expires", d.expiresOn]] : [])],
      cta: { label: "Activate your account", url: d.url },
      note: "If you weren't expecting this invitation, you can ignore this email.",
    };
    return { subject: `You're invited to ZeePrep as a ${role}`, html: renderEmail(o), text: textVersion(o) };
  },
  teacherApprovalRequest(d) {
    const o = {
      badge: "Action needed",
      tone: "amber",
      heading: "A teacher is waiting for approval",
      preheader: `${d.name} registered as a teacher and needs approval.`,
      paragraphs: ["A new teacher registered on ZeePrep and is waiting for a Super Admin to approve the account."],
      details: [["Name", d.name], ["Email", d.email], ["Subject", d.subject || "—"], ["Class", d.grade ? String(d.grade) : "—"]],
      cta: { label: "Review request", url: `${SITE}/admin/users?tab=approvals` },
    };
    return { subject: `Teacher approval needed: ${d.name}`, html: renderEmail(o), text: textVersion(o) };
  },
  teacherApproved(d) {
    const o = {
      badge: "Approved",
      tone: "green",
      heading: "Your teacher account is approved",
      preheader: "You can now sign in to ZeePrep.",
      paragraphs: [`Hello ${esc(d.name || "there")},`, "Your ZeePrep teacher account has been approved. You can now sign in and start creating exams."],
      details: [["Email", d.email], ...(d.loginId ? [["Login ID", d.loginId]] : [])],
      cta: { label: "Sign in to ZeePrep", url: `${SITE}/login` },
    };
    return { subject: "Your ZeePrep teacher account is approved", html: renderEmail(o), text: textVersion(o) };
  },
  teacherRejected(d) {
    const o = {
      badge: "Update",
      tone: "amber",
      heading: "Your teacher registration was not approved",
      paragraphs: [`Hello ${esc(d.name || "there")},`, "Your request for a ZeePrep teacher account was not approved. If you think this is a mistake, please contact your school administrator."],
    };
    return { subject: "Your ZeePrep teacher registration", html: renderEmail(o), text: textVersion(o) };
  },
  notice(d) {
    const o = { heading: d.subject || "ZeePrep notification", paragraphs: String(d.text || "").split(/\n{2,}/).map(esc).filter(Boolean) };
    return { subject: d.subject || "ZeePrep notification", html: renderEmail(o), text: textVersion(o) };
  },
};

function renderTemplate(name, data) {
  const fn = TEMPLATES[name];
  if (!fn) throw new Error(`Unknown email template: ${name}`);
  return fn(data || {});
}

module.exports = { renderEmail, renderTemplate, TEMPLATES, SITE };
