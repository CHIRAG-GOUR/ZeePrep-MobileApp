/// <reference types="node" />
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { renderTemplate } = require("../../functions/lib/email.js");

describe("email templates", () => {
  it("renders the invitation with escaped data, LMS colours and a text version", () => {
    const t = renderTemplate("invitation", {
      name: "Asha <script>", email: "a@x.test", role: "teacher", schoolName: "CCWS",
      url: "https://zeeprep01.web.app/invite/abc", expiresOn: "Mon Dec 08 2026",
    });
    expect(t.subject).toBe("You're invited to ZeePrep as a Teacher");
    expect(t.html).not.toContain("<script>");
    expect(t.html).toContain("#4F46E5");
    expect(t.html).toContain("https://zeeprep01.web.app/invite/abc");
    expect(t.text).toContain("https://zeeprep01.web.app/invite/abc");
  });

  it.each(["teacherApprovalRequest", "teacherApproved", "teacherRejected", "notice"])("renders %s", (name) => {
    const t = renderTemplate(name, { name: "X", email: "x@x.test", subject: "Hello", text: "Body" });
    expect(t.subject).toBeTruthy();
    expect(t.html).toContain("ZeePrep");
  });

  it("rejects unknown templates", () => {
    expect(() => renderTemplate("nope", {})).toThrow(/Unknown email template/);
  });
});
