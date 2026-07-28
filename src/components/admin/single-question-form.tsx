"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useCreateQuestion } from "@/hooks/use-questions";
import { useSubjectsQuery } from "@/hooks/use-subjects";
import { GRADES, QUESTION_SECTIONS, DIFFICULTY_RANGE } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Plus, CheckCircle2, AlertCircle, FileQuestion, Sparkles } from "lucide-react";

const spring = { type: "spring" as const, stiffness: 220, damping: 26 };

interface FormData {
  text: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  explanation: string;
  grade: string;
  subjectId: string;
  topicId: string;
  difficulty: number;
  section: string;
}

const INITIAL_FORM: FormData = {
  text: "", optionA: "", optionB: "", optionC: "", optionD: "",
  correctOption: "a", explanation: "", grade: "10", subjectId: "",
  topicId: "", difficulty: 0, section: "A",
};

function validate(form: FormData): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.text.trim()) errors.text = "Question text is required";
  if (!form.optionA.trim()) errors.optionA = "Option A is required";
  if (!form.optionB.trim()) errors.optionB = "Option B is required";
  if (!form.optionC.trim()) errors.optionC = "Option C is required";
  if (!form.optionD.trim()) errors.optionD = "Option D is required";
  if (!form.explanation.trim()) errors.explanation = "Explanation is required";
  if (!form.subjectId) errors.subjectId = "Subject is required";
  if (!form.topicId.trim()) errors.topicId = "Topic is required";
  return errors;
}

export function SingleQuestionForm() {
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const { data: subjects } = useSubjectsQuery();
  const { mutateAsync: createQuestion, isPending } = useCreateQuestion();

  const update = (key: keyof FormData, value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    try {
      await createQuestion({
        text: form.text,
        options: [
          { id: "a", text: form.optionA },
          { id: "b", text: form.optionB },
          { id: "c", text: form.optionC },
          { id: "d", text: form.optionD },
        ],
        correctOptionId: form.correctOption,
        explanation: form.explanation,
        metadata: {
          grade: form.grade,
          subjectId: form.subjectId,
          topicId: form.topicId,
          difficulty: form.difficulty,
          section: form.section as "A" | "B" | "C",
        },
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
              <CardTitle>Add New Question</CardTitle>
              <CardDescription>Create a single question with metadata for the question bank</CardDescription>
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
                value={form.text}
                onChange={(e) => update("text", e.target.value)}
                placeholder="Enter the question text..."
                rows={3}
                className={cn(
                  "flex w-full rounded-[14px] border-2 border-ink-mid/20 bg-[rgba(255,255,255,0.7)] px-4 py-3 text-sm text-text-on-light transition-all placeholder:text-text-on-light-muted focus:border-ink-mid focus:outline-none focus:ring-2 focus:ring-ink-mid/20 resize-none",
                  errors.text && "border-accent-coral/50"
                )}
              />
              {errors.text && <p className="text-xs text-accent-coral">{errors.text}</p>}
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
                        onClick={() => update("correctOption", label.toLowerCase())}
                        className={cn(
                          "h-7 w-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 transition-all",
                          form.correctOption === label.toLowerCase()
                            ? "bg-ink-mid text-white"
                            : "bg-[rgba(6,78,59,0.08)] text-text-on-light-muted hover:bg-[rgba(6,78,59,0.12)]"
                        )}
                      >
                        {label}
                      </button>
                      <Input
                        placeholder={`Option ${label}`}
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
                <Sparkles className="h-3 w-3 inline mr-1" />
                Click a letter to mark it as the correct answer. Currently: <span className="font-bold text-ink-deep">{form.correctOption.toUpperCase()}</span>
              </p>
            </div>

            {/* Explanation */}
            <div className="space-y-2">
              <Label htmlFor="explanation">Explanation</Label>
              <textarea
                id="explanation"
                value={form.explanation}
                onChange={(e) => update("explanation", e.target.value)}
                placeholder="Explain the correct answer..."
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
                {/* Grade */}
                <div className="space-y-2">
                  <Label htmlFor="grade">Grade</Label>
                  <select
                    id="grade"
                    value={form.grade}
                    onChange={(e) => update("grade", e.target.value)}
                    className="flex h-11 w-full rounded-[14px] border-2 border-ink-mid/20 bg-[rgba(255,255,255,0.7)] px-4 py-2 text-sm text-text-on-light focus:border-ink-mid focus:outline-none focus:ring-2 focus:ring-ink-mid/20"
                  >
                    {GRADES.map((g) => <option key={g} value={g}>Grade {g}</option>)}
                  </select>
                </div>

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
                    {subjects?.map((s) => <option key={s.subjectId} value={s.subjectId}>{s.name}</option>)}
                  </select>
                  {errors.subjectId && <p className="text-xs text-accent-coral">{errors.subjectId}</p>}
                </div>

                {/* Topic */}
                <div className="space-y-2">
                  <Label htmlFor="topic">Topic</Label>
                  <Input
                    id="topic"
                    placeholder="e.g. Algebra, Mechanics"
                    value={form.topicId}
                    onChange={(e) => update("topicId", e.target.value)}
                    className={cn(errors.topicId && "border-accent-coral/50")}
                  />
                  {errors.topicId && <p className="text-xs text-accent-coral">{errors.topicId}</p>}
                </div>

                {/* Section */}
                <div className="space-y-2">
                  <Label>Section</Label>
                  <div className="flex gap-2">
                    {QUESTION_SECTIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => update("section", sec)}
                        className={cn(
                          "flex-1 h-11 rounded-[14px] border-2 text-sm font-semibold transition-all",
                          form.section === sec
                            ? "border-ink-mid bg-ink-mid text-white"
                            : "border-ink-mid/20 text-text-on-light-muted hover:border-ink-mid/40"
                        )}
                      >
                        {sec}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Difficulty Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="difficulty">Difficulty (IRT θ)</Label>
                  <Badge variant="outline" className="font-mono text-xs">
                    {form.difficulty > 0 ? "+" : ""}{form.difficulty.toFixed(1)}
                  </Badge>
                </div>
                <input
                  type="range"
                  id="difficulty"
                  min={DIFFICULTY_RANGE.min}
                  max={DIFFICULTY_RANGE.max}
                  step={0.1}
                  value={form.difficulty}
                  onChange={(e) => update("difficulty", parseFloat(e.target.value))}
                  className="w-full accent-[--ink-mid]"
                />
                <div className="flex justify-between text-[10px] text-text-on-light-muted">
                  <span>Easy ({DIFFICULTY_RANGE.min})</span>
                  <span>Hard (+{DIFFICULTY_RANGE.max})</span>
                </div>
              </div>
            </div>

            {/* Submit */}
            <Button type="submit" className="w-full h-12 text-base rounded-full" disabled={isPending}>
              {isPending ? (
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full" />
              ) : (
                <>
                  <Plus className="h-5 w-5 mr-2" />
                  Add Question to Bank
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  );
}
