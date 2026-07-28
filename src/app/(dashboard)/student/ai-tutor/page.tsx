import { AiTutorChat } from "@/components/student/ai-tutor-chat";

export default function AiTutorPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800">AI Study Companion</h1>
        <p className="text-sm text-slate-500 mt-1">Ask questions and get Socratic tutoring</p>
      </div>
      <AiTutorChat />
    </div>
  );
}