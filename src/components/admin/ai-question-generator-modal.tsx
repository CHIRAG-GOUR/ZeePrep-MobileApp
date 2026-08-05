"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { generateAIQuestions } from "@/lib/ai-question-generator";
import { useAuthStore } from "@/stores/auth-store";
import { Sparkles, CheckCircle2, Loader2 } from "lucide-react";

interface AIQuestionGenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AIQuestionGeneratorModal({ isOpen, onClose, onSuccess }: AIQuestionGenModalProps) {
  const { user } = useAuthStore();
  const [topic, setTopic] = useState("");
  const [subjectId, setSubjectId] = useState("physics");
  const [grade, setGrade] = useState("10");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedCount, setGeneratedCount] = useState<number | null>(null);

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    setIsGenerating(true);
    setGeneratedCount(null);
    try {
      const generated = await generateAIQuestions({
        topic: topic.trim(),
        subjectId,
        grade,
        count,
        difficulty,
        teacherUid: user?.uid || "teacher_pa1",
      });
      setGeneratedCount(generated.length);
      onSuccess();
    } catch (err) {
      console.error("[AIQuestionGenModal] Error:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-black text-slate-900">
                Optional AI Question Generator
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Automatically generate curriculum-aligned questions with solutions
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {generatedCount !== null ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-3 my-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
            <h3 className="text-base font-extrabold text-emerald-900">
              Questions Generated & Saved!
            </h3>
            <p className="text-xs text-emerald-700 font-medium">
              Successfully generated <strong>{generatedCount} questions</strong> for topic: "{topic}" and added them to your Question Bank.
            </p>
            <Button
              onClick={() => {
                setGeneratedCount(null);
                onClose();
              }}
              className="mt-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl px-6"
            >
              Done
            </Button>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Topic / Chapter Name</label>
              <input
                type="text"
                placeholder="e.g. Newton's Laws of Motion, Trigonometry, Acids and Bases"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800 focus:ring-2 focus:ring-indigo-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Subject</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800"
                >
                  <option value="physics">Physics</option>
                  <option value="chemistry">Chemistry</option>
                  <option value="mathematics">Mathematics</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Grade Level</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800"
                >
                  {["6", "7", "8", "9", "10", "11", "12"].map((g) => (
                    <option key={g} value={g}>Class {g}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Number of Questions (1 - 100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={count}
                  onChange={(e) => {
                    const val = Math.min(100, Math.max(1, Number(e.target.value) || 1));
                    setCount(val);
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800 focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                  placeholder="Quantity (1 - 100)"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Difficulty Level</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as any)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {generatedCount === null && (
          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              variant="outline"
              onClick={onClose}
              className="h-10 px-4 border-slate-200 text-slate-600 font-bold text-xs rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || !topic.trim()}
              className="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl gap-2 shadow-lg shadow-indigo-600/30"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-300" /> Generate Questions
                </>
              )}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
