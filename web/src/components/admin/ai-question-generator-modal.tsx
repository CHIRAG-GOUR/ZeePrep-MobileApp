"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  generateAIQuestions,
  saveSelectedAIQuestions,
  validateQuestionQuality,
  type AIQuestionGenParams,
} from "@/lib/ai-question-generator";
import { useAuthStore } from "@/stores/auth-store";
import type { Question } from "@/types";
import {
  Sparkles,
  CheckCircle2,
  Loader2,
  CheckSquare,
  Square,
  Trash2,
  Edit2,
  Eye,
  AlertTriangle,
  FileCheck,
  Lock,
  ChevronRight,
} from "lucide-react";

interface AIQuestionGenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AIQuestionGeneratorModal({ isOpen, onClose, onSuccess }: AIQuestionGenModalProps) {
  const { user } = useAuthStore();

  // User Subject Lock Check
  const isTeacher = Boolean(user?.role === "teacher" || (user?.email && !user.email.includes("superadmin")));
  const teacherSubject = (user as any)?.subject || (user as any)?.subjectId || "Physics";

  // Form Controls State
  const [board, setBoard] = useState("CBSE");
  const [grade, setGrade] = useState("10");
  const [stream, setStream] = useState("Science");
  const [subjectId, setSubjectId] = useState(isTeacher ? teacherSubject : "Physics");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<"1" | "2" | "3">("2");
  const [bloomsLevel, setBloomsLevel] = useState("Understanding");

  // Keep teacher subject locked if teacher
  useEffect(() => {
    if (isTeacher && teacherSubject) {
      setSubjectId(teacherSubject);
    }
  }, [isTeacher, teacherSubject]);

  // Generation & Review State
  const [step, setStep] = useState<"form" | "review" | "success">("form");
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState("");
  const [generatedQuestions, setGeneratedQuestions] = useState<Question[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);

  // Saving state
  const [isSaving, setIsSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    setGenError("");
    setIsGenerating(true);

    try {
      const generated = await generateAIQuestions({
        board,
        grade,
        stream,
        subjectId,
        topic: topic.trim(),
        count: Math.min(100, Math.max(1, count)),
        difficulty,
        bloomsLevel,
        teacherUid: user?.uid || "teacher_pa1",
      });

      setGeneratedQuestions(generated);
      // Pre-select everything except questions whose key the second check disputed
      setSelectedIds(new Set(generated.filter((q) => q.answerCheck !== "disagreed").map((q) => q.id)));
      setStep("review");
    } catch (err) {
      console.error("[AIQuestionGenModal] Generation Error:", err);
      setGenError(err instanceof Error ? err.message : "Could not generate questions. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === generatedQuestions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(generatedQuestions.map((q) => q.id)));
    }
  };

  const toggleSelectQuestion = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleDeleteQuestion = (id: string) => {
    setGeneratedQuestions((prev) => prev.filter((q) => q.id !== id));
    const next = new Set(selectedIds);
    next.delete(id);
    setSelectedIds(next);
  };

  const handleSaveSelected = async () => {
    const toSave = generatedQuestions.filter((q) => selectedIds.has(q.id));
    if (toSave.length === 0) return;

    setIsSaving(true);
    try {
      const countSaved = await saveSelectedAIQuestions(toSave);
      setSavedCount(countSaved);
      setStep("success");
      onSuccess();
    } catch (err) {
      console.error("[AIQuestionGenModal] Save Error:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setStep("form");
    setGeneratedQuestions([]);
    setSelectedIds(new Set());
    setSavedCount(0);
    setTopic("");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-600">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-black text-slate-900">
                  AI Question Bank Generator
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Generate curriculum-aligned questions with manual review & selection before saving
                </DialogDescription>
              </div>
            </div>
            <Badge variant="outline" className="bg-indigo-50 text-indigo-700 font-extrabold text-[10px]">
              AI Powered
            </Badge>
          </div>
        </DialogHeader>

        {/* STEP 1: FORM CONTROLS */}
        {step === "form" && (
          <div className="space-y-5 py-3">
            {/* Academic Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Board</Label>
                <Select value={board} onValueChange={setBoard}>
                  <SelectTrigger className="h-10 rounded-xl bg-canvas border-slate-200 text-xs font-bold">
                    <SelectValue placeholder="Select Board" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CBSE">CBSE</SelectItem>
                    <SelectItem value="ICSE">ICSE</SelectItem>
                    <SelectItem value="IB">IB</SelectItem>
                    <SelectItem value="State Board">State Board</SelectItem>
                    <SelectItem value="JEE">JEE Prep</SelectItem>
                    <SelectItem value="NEET">NEET Prep</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Class / Grade</Label>
                <Select value={grade} onValueChange={setGrade}>
                  <SelectTrigger className="h-10 rounded-xl bg-canvas border-slate-200 text-xs font-bold">
                    <SelectValue placeholder="Select Grade" />
                  </SelectTrigger>
                  <SelectContent>
                    {["6", "7", "8", "9", "10", "11", "12"].map((g) => (
                      <SelectItem key={g} value={g}>Class {g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Stream</Label>
                <Select value={stream} onValueChange={setStream}>
                  <SelectTrigger className="h-10 rounded-xl bg-canvas border-slate-200 text-xs font-bold">
                    <SelectValue placeholder="Select Stream" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Science">Science</SelectItem>
                    <SelectItem value="Commerce">Commerce</SelectItem>
                    <SelectItem value="Arts">Arts</SelectItem>
                    <SelectItem value="General">General</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Subject (Locked for Teacher) & Topic */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-700">Subject</Label>
                  {isTeacher && (
                    <span className="text-[10px] text-amber-600 font-bold flex items-center gap-1">
                      <Lock className="h-3 w-3" /> Teacher Subject Locked
                    </span>
                  )}
                </div>
                <Select
                  value={subjectId}
                  onValueChange={setSubjectId}
                  disabled={isTeacher}
                >
                  <SelectTrigger className={`h-10 rounded-xl border-slate-200 text-xs font-bold ${isTeacher ? "bg-amber-50/50 text-slate-700" : "bg-canvas"}`}>
                    <SelectValue placeholder="Select Subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {["Physics", "Chemistry", "Mathematics", "Biology", "Science", "English", "Computer Science"].map((sub) => (
                      <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Topic / Chapter Name *</Label>
                <Input
                  type="text"
                  aria-label="e.g. Chemical Reactions, Kinematics, Trigonometry" placeholder="e.g. Chemical Reactions, Kinematics, Trigonometry"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="h-10 rounded-xl bg-canvas border-slate-200 text-xs font-bold text-slate-800"
                />
              </div>
            </div>

            {/* Quantity (1-100) & Difficulty Level & Bloom's */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Question Quantity (1 - 100)</Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={count}
                  onChange={(e) => setCount(Math.min(100, Math.max(1, parseInt(e.target.value) || 1)))}
                  className="h-10 rounded-xl bg-canvas border-slate-200 text-xs font-bold text-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Difficulty Level</Label>
                <Select value={difficulty} onValueChange={(v: any) => setDifficulty(v)}>
                  <SelectTrigger className="h-10 rounded-xl bg-canvas border-slate-200 text-xs font-bold">
                    <SelectValue placeholder="Select Difficulty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Level 1 (Foundation / Easy)</SelectItem>
                    <SelectItem value="2">Level 2 (Intermediate / Application)</SelectItem>
                    <SelectItem value="3">Level 3 (Advanced / HOTS)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Bloom's Taxonomy Level</Label>
                <Select value={bloomsLevel} onValueChange={setBloomsLevel}>
                  <SelectTrigger className="h-10 rounded-xl bg-canvas border-slate-200 text-xs font-bold">
                    <SelectValue placeholder="Select Bloom's" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Remembering">Remembering</SelectItem>
                    <SelectItem value="Understanding">Understanding</SelectItem>
                    <SelectItem value="Applying">Applying</SelectItem>
                    <SelectItem value="Analyzing">Analyzing</SelectItem>
                    <SelectItem value="Evaluating">Evaluating</SelectItem>
                    <SelectItem value="Creating">Creating</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {genError && (
              <p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                {genError}
              </p>
            )}

            <DialogFooter className="pt-4">
              <Button
                variant="outline"
                onClick={onClose}
                className="h-11 rounded-xl text-xs font-bold px-5"
              >
                Cancel
              </Button>
              <Button
                disabled={!topic.trim() || isGenerating}
                onClick={handleGenerate}
                className="h-11 rounded-xl text-xs font-bold px-6 bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-lg shadow-indigo-200"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating {count} Questions...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Generate Questions with AI
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* STEP 2: MANUAL REVIEW & SELECTION SCREEN */}
        {step === "review" && (
          <div className="space-y-4 py-2">
            {/* Top Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-canvas p-4 rounded-2xl border border-slate-200">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <FileCheck className="h-4 w-4 text-indigo-600" />
                  Generated Questions Review ({selectedIds.size} / {generatedQuestions.length} Selected)
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Select questions to save into Question Bank. Unselected questions will be discarded.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleSelectAll}
                  className="h-9 px-3 rounded-xl text-xs font-extrabold bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                >
                  {selectedIds.size === generatedQuestions.length ? (
                    <>
                      <Square className="h-3.5 w-3.5 mr-1.5 text-slate-500" /> Deselect All
                    </>
                  ) : (
                    <>
                      <CheckSquare className="h-3.5 w-3.5 mr-1.5 text-indigo-600" /> Select All ({generatedQuestions.length})
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Questions List */}
            <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
              {generatedQuestions.map((q, idx) => {
                const isSelected = selectedIds.has(q.id);
                const quality = validateQuestionQuality(q);

                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      isSelected
                        ? "bg-indigo-50/40 border-indigo-300 shadow-xs"
                        : "bg-white border-slate-200 opacity-75"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleSelectQuestion(q.id)}
                        className="mt-0.5 text-indigo-600 focus:outline-none shrink-0"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-5 w-5 text-indigo-600" />
                        ) : (
                          <Square className="h-5 w-5 text-slate-300" />
                        )}
                      </button>

                      <div className="flex-1 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-800">Q{idx + 1}.</span>
                            <Badge className="bg-indigo-100 text-indigo-800 font-extrabold text-[10px] px-2 py-0.5 rounded-full">
                              AI Generated
                            </Badge>
                            <Badge className="bg-slate-100 text-slate-700 font-bold text-[10px] px-2 py-0.5 rounded-full">
                              Level {q.difficulty}
                            </Badge>
                            <Badge className="bg-emerald-50 text-emerald-700 font-bold text-[10px] px-2 py-0.5 rounded-full">
                              {q.bloomsTaxonomy}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setPreviewQuestion(q)}
                              className="h-8 w-8 text-slate-400 hover:text-slate-700"
                              title="Preview"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setEditingQuestion(q)}
                              className="h-8 w-8 text-slate-400 hover:text-indigo-600"
                              title="Edit"
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="h-8 w-8 text-slate-400 hover:text-rose-600"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        <p className="text-xs font-bold text-slate-900">{q.questionText}</p>

                        {q.answerCheck === "disagreed" ? (
                          <div className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-300 flex items-start gap-1.5 font-medium">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-px" />
                            <span><strong>Check the answer key.</strong> {q.answerCheckNote}</span>
                          </div>
                        ) : (
                          <p className={`text-[11px] font-semibold ${q.answerCheck === "agreed" ? "text-emerald-700" : "text-slate-500"}`}>
                            {q.answerCheck === "agreed" ? "✓ Answer confirmed by a second AI check" : "Answer not double-checked"}
                          </p>
                        )}

                        {!quality.isValid && (
                          <div className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200 flex items-center gap-1.5 font-medium">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            <span>Quality Warning: {quality.issues.join(", ")}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          {q.options.map((opt) => {
                            const isAns = q.correctAnswer === opt.id;
                            return (
                              <div
                                key={opt.id}
                                className={`p-2 rounded-lg border flex items-center gap-2 ${
                                  isAns
                                    ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold"
                                    : "bg-white border-slate-100 text-slate-600"
                                }`}
                              >
                                <span>{opt.text}</span>
                                {isAns && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 ml-auto shrink-0" />}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <DialogFooter className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <Button
                variant="outline"
                onClick={handleReset}
                className="h-11 rounded-xl text-xs font-bold px-5 w-full sm:w-auto"
              >
                Back to Generation Setup
              </Button>
              <Button
                disabled={selectedIds.size === 0 || isSaving}
                onClick={handleSaveSelected}
                className="h-11 rounded-xl text-xs font-bold px-8 bg-emerald-600 hover:bg-emerald-700 text-white gap-2 shadow-lg shadow-emerald-200 w-full sm:w-auto"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Saving Selected...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" /> Save Selected ({selectedIds.size}) to Question Bank
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* STEP 3: SUCCESS CONFIRMATION */}
        {step === "success" && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-8 text-center space-y-4 my-2">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <h3 className="text-lg font-black text-emerald-900">
              Questions Successfully Saved!
            </h3>
            <p className="text-xs text-emerald-700 font-bold max-w-md mx-auto">
              Added <strong>{savedCount} selected questions</strong> for topic "{topic}" to the Question Bank with full AI metadata & analytics.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Button
                onClick={handleReset}
                variant="outline"
                className="h-10 rounded-xl text-xs font-bold px-5 border-emerald-300 text-emerald-800 hover:bg-emerald-100"
              >
                Generate More
              </Button>
              <Button
                onClick={onClose}
                className="h-10 rounded-xl text-xs font-bold px-6 bg-emerald-700 hover:bg-emerald-800 text-white"
              >
                Done
              </Button>
            </div>
          </div>
        )}

        {/* INLINE QUESTION EDIT MODAL */}
        {editingQuestion && (
          <Dialog open={!!editingQuestion} onOpenChange={() => setEditingQuestion(null)}>
            <DialogContent className="max-w-md bg-white rounded-2xl p-6 border border-slate-200 shadow-xl">
              <DialogHeader>
                <DialogTitle className="text-base font-black">Edit Generated Question</DialogTitle>
              </DialogHeader>

              <div className="space-y-3 py-2 text-xs">
                <div className="space-y-1">
                  <Label className="font-bold">Question Text</Label>
                  <Input
                    value={editingQuestion.questionText}
                    onChange={(e) =>
                      setEditingQuestion({ ...editingQuestion, questionText: e.target.value })
                    }
                    className="h-9 font-bold text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="font-bold">Options</Label>
                  {editingQuestion.options.map((opt, idx) => (
                    <div key={opt.id} className="flex items-center gap-2">
                      <Input
                        value={opt.text}
                        onChange={(e) => {
                          const updatedOpts = [...editingQuestion.options];
                          updatedOpts[idx] = { ...opt, text: e.target.value };
                          setEditingQuestion({ ...editingQuestion, options: updatedOpts });
                        }}
                        className="h-8 text-xs font-medium"
                      />
                      <Button
                        type="button"
                        variant={editingQuestion.correctAnswer === opt.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => setEditingQuestion({ ...editingQuestion, correctAnswer: opt.id })}
                        className="h-8 px-2 text-[10px] shrink-0 font-bold"
                      >
                        {editingQuestion.correctAnswer === opt.id ? "Correct" : "Set Correct"}
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-1">
                  <Label className="font-bold">Explanation</Label>
                  <Input
                    value={editingQuestion.explanation || ""}
                    onChange={(e) =>
                      setEditingQuestion({ ...editingQuestion, explanation: e.target.value })
                    }
                    className="h-9 font-medium text-xs"
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  onClick={() => {
                    setGeneratedQuestions((prev) =>
                      prev.map((q) => (q.id === editingQuestion.id ? editingQuestion : q))
                    );
                    setEditingQuestion(null);
                  }}
                  className="bg-indigo-600 text-white font-bold text-xs rounded-xl h-9 px-4"
                >
                  Save Edits
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        {/* PREVIEW MODAL */}
        {previewQuestion && (
          <Dialog open={!!previewQuestion} onOpenChange={() => setPreviewQuestion(null)}>
            <DialogContent className="max-w-md bg-white rounded-2xl p-6 border border-slate-200 shadow-xl">
              <DialogHeader>
                <DialogTitle className="text-base font-black">Question Preview</DialogTitle>
              </DialogHeader>

              <div className="space-y-3 py-2 text-xs">
                <p className="font-bold text-slate-900">{previewQuestion.questionText}</p>
                <div className="space-y-1.5">
                  {previewQuestion.options.map((opt) => {
                    const isAns = previewQuestion.correctAnswer === opt.id;
                    return (
                      <div
                        key={opt.id}
                        className={`p-2.5 rounded-xl border text-xs font-medium flex items-center justify-between ${
                          isAns ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold" : "bg-canvas border-slate-200 text-slate-700"
                        }`}
                      >
                        <span>{opt.text}</span>
                        {isAns && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                      </div>
                    );
                  })}
                </div>
                {previewQuestion.explanation && (
                  <div className="p-3 bg-canvas rounded-xl border border-slate-200 text-[11px] text-slate-600">
                    <strong>Explanation:</strong> {previewQuestion.explanation}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button onClick={() => setPreviewQuestion(null)} className="h-9 text-xs font-bold rounded-xl">
                  Close Preview
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </DialogContent>
    </Dialog>
  );
}
