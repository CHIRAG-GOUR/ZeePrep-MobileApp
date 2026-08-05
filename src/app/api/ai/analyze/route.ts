import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { rawQuestions, subject, grade, level } = await req.json();

    // Server-side secret key (never exposed to client browser)
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        success: false,
        error: { code: "NO_API_KEY", message: "Gemini API key is not configured on the server." }
      }, { status: 500 });
    }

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
