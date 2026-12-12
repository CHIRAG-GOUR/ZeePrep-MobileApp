"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateQuestion } from "@/hooks/use-questions";
import { useSubjectsQuery } from "@/hooks/use-subjects";
import { cn } from "@/lib/utils";
import { FileQuestion, CheckCircle2, AlertCircle, Sparkles, Loader2 } from "lucide-react";
import type { DifficultyLevel, QuestionType, Subject } from "@/types";

const spring = { type: "spring" as const, stiffness: 220, damping: 26 };

interface FormData {
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: "A" | "B" | "C" | "D";
  explanation: string;
  subjectId: string;
  chapterId: string;
  topicId: string;
  difficulty: DifficultyLevel;
  questionType: QuestionType;
  marks: number;
  negativeMarks: number;
}

const INITIAL_FORM: FormData = {
  questionText: "",
  optionA: "",
  optionB: "",
  optionC: "",
  optionD: "",
  correctAnswer: "A",
  explanation: "",
  subjectId: "",
  chapterId: "ch-1",
  topicId: "top-1",
  difficulty: 1,
  questionType: "mcq",
  marks: 4,
  negativeMarks: 1,
};

const DIFFICULTY_LEVELS: { value: DifficultyLevel; label: string; color: string }[] = [
  { value: 1, label: "L1 Easy", color: "bg-emerald-500 text-white" },
  { value: 2, label: "L2 Medium", color: "bg-amber-500 text-white" },
  { value: 3, label: "L3 Hard", color: "bg-rose-500 text-white" },
];

function validate(form: FormData): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.questionText.trim()) errors.questionText = "Question text is required";
  if (!form.optionA.trim()) errors.optionA = "Option A is required";
  if (!form.optionB.trim()) errors.optionB = "Option B is required";
  if (!form.optionC.trim()) errors.optionC = "Option C is required";
  if (!form.optionD.trim()) errors.optionD = "Option D is required";
  if (!form.explanation.trim()) errors.explanation = "Explanation is required";
  if (!form.subjectId) errors.subjectId = "Subject is required";
  return errors;
}

export function SingleQuestionForm() {
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const { data: subjects } = useSubjectsQuery();
  const { mutateAsync: createQuestion, isPending } = useCreateQuestion();

  const update = <K extends keyof FormData>(key: K, value: FormData[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    try {
      await createQuestion({
        questionText: form.questionText,
        options: [
          { id: "A", text: form.optionA },
          { id: "B", text: form.optionB },
          { id: "C", text: form.optionC },
          { id: "D", text: form.optionD },
        ],
        correctAnswer: form.correctAnswer,
        explanation: form.explanation,
        subjectId: form.subjectId,
        chapterId: form.chapterId,
        topicId: form.topicId,
        difficulty: form.difficulty,
        questionType: form.questionType,
        marks: form.marks,
        negativeMarks: form.negativeMarks,
        status: "active",
        createdBy: "admin",
      });
      setSuccess(true);
      setForm(INITIAL_FORM);
      setTimeout(() => setSuccess(false), 3000);
    } catch {
      setErrors({ submit: "Failed to create question. Please try again." });
    }
  };

  const optionLabels = ["A", "B", "C", "D"] as const;
  const optionKeys = ["optionA", "optionB", "optionC", "optionD"] as const;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      className="max-w-2xl mx-auto"
    >
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-full bg-[rgba(6,78,59,0.08)] flex items-center justify-center">
              <FileQuestion size={20} className="text-ink-deep" />
            </div>
            <div>
              <CardTitle className="font-display">Add New Question</CardTitle>
              <CardDescription>Create a single question with difficulty rating (Level 1-3)</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Success message */}
            {success && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[14px] bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3"
              >
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <p className="text-sm font-medium text-emerald-800">Question created successfully!</p>
              </motion.div>
            )}

            {errors.submit && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[14px] bg-[rgba(224,92,75,0.08)] border border-accent-coral/20 p-4 flex items-center gap-3"
              >
                <AlertCircle className="h-5 w-5 text-accent-coral shrink-0" />
                <p className="text-sm font-medium text-accent-coral">{errors.submit}</p>
              </motion.div>
            )}

            {/* Question Text */}
            <div className="space-y-2">
              <Label htmlFor="question-text">Question Text</Label>
              <textarea
                id="question-text"
                value={form.questionText}
                onChange={(e) => update("questionText", e.target.value)}
                placeholder="Enter the question text..."
                rows={3}
                className={cn(
                  "flex w-full rounded-[14px] border-2 border-ink-mid/20 bg-[rgba(255,255,255,0.7)] px-4 py-3 text-sm text-text-on-light transition-all placeholder:text-text-on-light-muted focus:border-ink-mid focus:outline-none focus:ring-2 focus:ring-ink-mid/20 resize-none",
                  errors.questionText && "border-accent-coral/50"
                )}
              />
              {errors.questionText && <p className="text-xs text-accent-coral">{errors.questionText}</p>}
            </div>

            {/* Options */}
            <div className="space-y-3">
              <Label>Answer Options</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {optionLabels.map((label, idx) => (
                  <div key={label} className="space-y-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => update("correctAnswer", label)}
                        className={cn(
                          "h-7 w-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 transition-all",
                          form.correctAnswer === label
                            ? "bg-ink-mid text-white"
                            : "bg-[rgba(6,78,59,0.08)] text-text-on-light-muted hover:bg-[rgba(6,78,59,0.12)]"
                        )}
                      >
                        {label}
                      </button>
                      <Input
                        aria-label={`Option ${label}`} placeholder={`Option ${label}`}
                        value={form[optionKeys[idx]]}
                        onChange={(e) => update(optionKeys[idx], e.target.value)}
                        className={cn(errors[optionKeys[idx]] && "border-accent-coral/50")}
                      />
                    </div>
                    {errors[optionKeys[idx]] && <p className="text-xs text-accent-coral pl-9">{errors[optionKeys[idx]]}</p>}
                  </div>
                ))}
              </div>
              <p className="text-xs text-text-on-light-muted">
                <Sparkles className="h-3 w-3 inline mr-1 text-accent-gold" />
                Click a letter button to mark it as the correct answer. Selected: <span className="font-bold text-ink-deep">{form.correctAnswer}</span>
              </p>
            </div>

            {/* Explanation */}
            <div className="space-y-2">
              <Label htmlFor="explanation">Explanation</Label>
              <textarea
                id="explanation"
                value={form.explanation}
                onChange={(e) => update("explanation", e.target.value)}
                placeholder="Explain the solution..."
                rows={2}
                className={cn(
                  "flex w-full rounded-[14px] border-2 border-ink-mid/20 bg-[rgba(255,255,255,0.7)] px-4 py-3 text-sm text-text-on-light transition-all placeholder:text-text-on-light-muted focus:border-ink-mid focus:outline-none focus:ring-2 focus:ring-ink-mid/20 resize-none",
                  errors.explanation && "border-accent-coral/50"
                )}
              />
              {errors.explanation && <p className="text-xs text-accent-coral">{errors.explanation}</p>}
            </div>

            {/* Metadata */}
            <div className="rounded-[16px] border border-[rgba(6,78,59,0.12)] bg-white/40 p-4 space-y-4">
              <p className="text-xs font-semibold text-text-on-light-muted uppercase tracking-wider">Question Metadata</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Subject */}
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject</Label>
                  <select
                    id="subject"
                    value={form.subjectId}
                    onChange={(e) => update("subjectId", e.target.value)}
                    className={cn(
                      "flex h-11 w-full rounded-[14px] border-2 border-ink-mid/20 bg-[rgba(255,255,255,0.7)] px-4 py-2 text-sm text-text-on-light focus:border-ink-mid focus:outline-none focus:ring-2 focus:ring-ink-mid/20",
                      errors.subjectId && "border-accent-coral/50"
                    )}
                  >
                    <option value="">Select subject</option>
                    {subjects?.map((s: Subject) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  {errors.subjectId && <p className="text-xs text-accent-coral">{errors.subjectId}</p>}
                </div>

                {/* Difficulty Level */}
                <div className="space-y-2">
                  <Label>Difficulty Level</Label>
                  <div className="flex gap-2">
                    {DIFFICULTY_LEVELS.map((level) => (
                      <button
                        key={level.value}
                        type="button"
                        onClick={() => update("difficulty", level.value)}
                        className={cn(
                          "flex-1 h-11 rounded-[14px] border-2 text-xs font-semibold transition-all flex items-center justify-center gap-1",
                          form.difficulty === level.value
                            ? `${level.color} border-transparent shadow-xs`
                            : "border-ink-mid/15 text-text-on-light-muted hover:border-ink-mid/30"
                        )}
                      >
                        {level.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              disabled={isPending}
              className="w-full h-12 rounded-full font-semibold"
            >
              {isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                "Create Question"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  );
}
