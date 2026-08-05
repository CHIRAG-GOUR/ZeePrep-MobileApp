import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { studentId, score, totalMarks, correctCount, incorrectCount, accuracy } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        success: false,
        error: { code: "NO_API_KEY", message: "Gemini API key is not configured." }
      }, { status: 500 });
    }

    const promptText = `
You are an expert educational data analyst assisting teachers.
Generate a highly detailed full report card and action plan for a student based on their exam performance.

Student: ${studentId || "Student"}
Score: ${score} / ${totalMarks}
Correct Answers: ${correctCount}
Incorrect Answers: ${incorrectCount}
Accuracy: ${accuracy}%

Provide a comprehensive HTML-formatted report that the teacher can read. Use semantic HTML tags (<h3>, <ul>, <li>, <strong>, <p>). Do NOT use markdown.
Include:
1. Executive Summary
2. <div class="text-emerald-700 bg-emerald-50 p-2 rounded"><strong>Strong Areas:</strong> ...</div> (Identify what they did well based on the accuracy).
3. <div class="text-rose-700 bg-rose-50 p-2 rounded mt-2"><strong>Weak Areas:</strong> ...</div> (Identify critical gaps).
4. Highly specific teaching interventions and next steps for the teacher.
Make it sound professional, pedagogical, and highly detailed.
`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini API error status ${res.status}`);
    }

    const json = await res.json();
    const outputText = json.candidates?.[0]?.content?.parts?.[0]?.text || "";

    // Clean up any markdown code blocks if the model accidentally includes them
    const cleanHtml = outputText.replace(/```html|```/g, "").trim();

    return NextResponse.json({
      success: true,
      data: { reportHtml: cleanHtml }
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown AI error";
    return NextResponse.json({
      success: false,
      error: { code: "AI_REPORT_FAILED", message }
    }, { status: 500 });
  }
}
