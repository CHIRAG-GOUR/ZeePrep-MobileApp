import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, rawQuestions, subject, grade, level, topic, count, bloomsLevel, stream, board } = body;

    // Server-side secret key
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        success: false,
        error: { code: "NO_API_KEY", message: "Gemini API key is not configured on the server." }
      }, { status: 500 });
    }

    // ─── ACTION 1: Generate AI Question Bank ─────────────────────────────
    if (action === "generate_questions") {
      const cleanTopics = (topic || "")
        .split(/[,;\n]/)
        .map((t: string) => t.replace(/[[\]]/g, "").trim())
        .filter((t: string) => t.length > 0);

      const topicStr = cleanTopics.length > 0 ? cleanTopics.join(", ") : (subject || "General");
      const targetCount = count || 5;

      const promptText = `
You are an expert AI curriculum item writer specializing in competitive and school examinations (CBSE, ICSE, JEE Main/Advanced, NEET, IB).
Create ${targetCount} UNIQUE, HIGH-QUALITY multiple-choice questions (MCQs) for Class ${grade || "10"} ${subject || "Science"}.
Target Topics: ${topicStr}
Difficulty Level: ${level || 2} (1=Easy, 2=Medium, 3=Hard)
Bloom's Taxonomy Level: ${bloomsLevel || "Application"}

STRICT FORMATTING AND QUALITY REQUIREMENTS:
1. Every single question MUST be unique and test different concepts, calculations, formulas, or applications within: ${topicStr}.
2. DO NOT prepend or prefix raw bracket tags like "[${topicStr}]" or repetitive introductory phrases like "According to principles of ${topicStr}". Write clear, natural, direct exam question text.
3. If multiple topics are listed (${topicStr}), distribute the questions across each sub-topic evenly.
4. Each question MUST have exactly 4 plausible option choices ("Option 1", "Option 2", "Option 3", "Option 4") with exactly 1 correct answer (answerIndex: 0, 1, 2, or 3).
5. Provide a clear, step-by-step educational explanation for the correct answer.

Return ONLY a valid JSON object matching this structure:
{
  "questions": [
    {
      "questionText": "Direct, clear professional question text without bracket tags",
      "options": ["Option A text", "Option B text", "Option C text", "Option D text"],
      "answerIndex": 0,
      "explanation": "Detailed step-by-step solution explanation",
      "bloomsLevel": "${bloomsLevel || "Understanding"}",
      "conceptsCovered": ["Concept 1", "Concept 2"],
      "skillsTested": ["Skill 1", "Skill 2"]
    }
  ]
}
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
      const jsonMatch = outputText.match(/\{[\s\S]*\}/);

      const parsedData = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
      const questionsList = parsedData?.questions || [];

      return NextResponse.json({
        success: true,
        questions: questionsList,
        data: parsedData,
      });
    }

    // ─── ACTION 2: Question Bank Categorization Analysis ─────────────────
    const promptText = `
You are an expert AI curriculum analyst specializing in competitive exams (JEE, NEET, SAT, CUET, CBSE, ICSE, IB).
Analyze the following questions for Grade ${grade} (${subject}, Difficulty Level ${level}).

Categorize these questions into their precise Chapters and Topics.

Return JSON format:
{
  "grade": "${grade}",
  "subject": "${subject}",
  "totalQuestionsAnalyzed": ${rawQuestions?.length || 0},
  "summary": "AI Categorization summary",
  "topics": [
    {
      "chapterName": "Chapter Title",
      "topicName": "Specific Topic Title",
      "questionCount": 10,
      "difficultyDistribution": { "level1Count": 5, "level2Count": 3, "level3Count": 2 },
      "suggestedTags": ["tag1", "tag2"]
    }
  ]
}

Questions:
${(rawQuestions || []).join("\n")}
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
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);

    const parsedData = jsonMatch ? JSON.parse(jsonMatch[0]) : { summary: outputText };

    return NextResponse.json({
      success: true,
      data: parsedData
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown AI error";
    return NextResponse.json({
      success: false,
      error: { code: "AI_ANALYSIS_FAILED", message }
    }, { status: 500 });
  }
}
