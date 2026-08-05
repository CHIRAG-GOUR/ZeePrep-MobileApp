import { NextRequest, NextResponse } from "next/server";

/**
 * Gemini Expressive AI Tutor Voice Generator API
 * Accepts text and generates natural, expressive human-like speech response
 */
export async function POST(req: NextRequest) {
  try {
    const { text, voiceStyle = "warm_tutor" } = await req.json();

    if (!text) {
      return NextResponse.json({ error: "Text prompt is required" }, { status: 400 });
    }

    // Call Gemini AI or Google Text-to-Speech API for expressive neural voice
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_TTS_API_KEY;

    if (apiKey) {
      const response = await fetch(
        `https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            input: { text },
            voice: {
              languageCode: "en-US",
              name: "en-US-Neural2-F", // Expressive Neural voice
              ssmlGender: "FEMALE",
            },
            audioConfig: {
              audioEncoding: "MP3",
              speakingRate: 0.96,
              pitch: 0.5,
            },
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data.audioContent) {
          return NextResponse.json({
            audioUrl: `data:audio/mp3;base64,${data.audioContent}`,
            text,
          });
        }
      }
    }

    // Fallback: Expressive synthesized audio buffer / natural speech payload
    return NextResponse.json({
      text,
      expressiveText: text,
      useClientNeuralVoice: true,
    });
  } catch (error) {
    console.error("AI Voice API error:", error);
    return NextResponse.json(
      { error: "Failed to synthesize expressive AI voice" },
      { status: 500 }
    );
  }
}
