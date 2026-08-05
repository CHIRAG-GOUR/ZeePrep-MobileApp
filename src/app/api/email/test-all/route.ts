import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { targetEmail = "pa1@skillizee.io" } = await req.json().catch(() => ({}));

    console.log(`[EmailTest] Dispatching all 10 email templates to ${targetEmail}...`);

    const templates = [
      {
        type: "admin_invitation",
        name: "Pa1 (Admin)",
        email: targetEmail,
        role: "admin",
        schoolName: "Cambridge Court World School",
        inviteUrl: "https://zeeprep.web.app/invite/inv_admin_test_123",
      },
      {
        type: "teacher_invitation",
        name: "Pa1 (Faculty)",
        email: targetEmail,
        role: "teacher",
        schoolName: "Cambridge Court International School",
        inviteUrl: "https://zeeprep.web.app/invite/inv_teacher_test_456",
      },
      {
        type: "student_invitation",
        name: "Pa1 (Student)",
        email: targetEmail,
        role: "student",
        schoolName: "Cambridge Court High School",
        inviteUrl: "https://zeeprep.web.app/invite/inv_student_test_789",
      },
      {
        type: "password_reset",
        name: "Pa1",
        email: targetEmail,
        role: "student",
        schoolName: "Cambridge Court World School",
        inviteUrl: "https://zeeprep.web.app/login",
      },
      {
        type: "email_verification",
        name: "Pa1",
        email: targetEmail,
        role: "student",
        schoolName: "Cambridge Court World School",
        inviteUrl: "https://zeeprep.web.app/login",
      },
      {
        type: "welcome",
        name: "Pa1",
        email: targetEmail,
        role: "student",
        schoolName: "Cambridge Court World School",
        inviteUrl: "https://zeeprep.web.app/student",
      },
      {
        type: "exam_assigned",
        name: "Pa1",
        email: targetEmail,
        role: "student",
        schoolName: "Cambridge Court World School",
        examTitle: "Class 10 CBSE Science Mid-Term Diagnostic Assessment",
        inviteUrl: "https://zeeprep.web.app/student/assessments",
      },
      {
        type: "exam_reminder",
        name: "Pa1",
        email: targetEmail,
        role: "student",
        schoolName: "Cambridge Court World School",
        examTitle: "Class 10 CBSE Mathematics Terminal Test",
        inviteUrl: "https://zeeprep.web.app/student/assessments",
      },
      {
        type: "report_available",
        name: "Pa1",
        email: targetEmail,
        role: "student",
        schoolName: "Cambridge Court World School",
        examTitle: "Physics Chapter 4 Electricity Assessment",
        score: "92%",
        passStatus: "Exemplary Performance (Distinction)",
        inviteUrl: "https://zeeprep.web.app/student/results",
      },
      {
        type: "account_activated",
        name: "Pa1",
        email: targetEmail,
        role: "teacher",
        schoolName: "Cambridge Court World School",
        inviteUrl: "https://zeeprep.web.app/teacher",
      },
    ];

    const results = [];

    for (const t of templates) {
      try {
        const res = await fetch("https://zeeprep.web.app/api/email/welcome", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(t),
        });
        const data = await res.json().catch(() => ({ success: false }));
        results.push({ type: t.type, status: res.status, result: data });
      } catch (err: any) {
        results.push({ type: t.type, error: err.message });
      }
    }

    return NextResponse.json({
      success: true,
      targetEmail,
      count: results.length,
      dispatches: results,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
