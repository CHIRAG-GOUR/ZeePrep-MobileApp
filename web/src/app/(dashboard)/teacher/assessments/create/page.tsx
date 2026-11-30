"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCreateAssessment } from "@/hooks/use-assessments";
import { useQuestions } from "@/hooks/use-questions";
import { useAuthStore } from "@/stores/auth-store";
import { ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CheckCircle2, Loader2, ArrowLeft, RefreshCw, Hand, Lock } from "lucide-react";
import type { ExamStatus, Question } from "@/types";
import Link from "next/link";
import { Timestamp } from "firebase/firestore";

interface FormData {
  title: string;
  description: string;
  board: string;
  grade: string;
  section: string;
  subjectId: string;
  level: "1" | "2" | "3";
  duration: number; // in minutes
  passingMarks: number; // percentage
  selectionMode: "manual" | "random_balanced" | "smart";
  maxQuestions: number;
  customTotalMarks: number;
  selectedQuestionIds: string[];
}

const GRADE_SUBJECTS: Record<string, string[]> = {
  "6": ["Science", "Mathematics", "English"],
  "7": ["Science", "Mathematics", "English"],
  "8": ["Science", "Mathematics", "English"],
  "9": ["Physics", "Chemistry", "Mathematics", "Biology", "English"],
  "10": ["Physics", "Chemistry", "Mathematics", "Biology", "English"],
  "11": ["Physics", "Chemistry", "Mathematics", "Computer Science", "English"],
  "12": ["Physics", "Chemistry", "Mathematics", "Computer Science", "English"],
};

export default function CreateAssessmentPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const isSuperadmin = user?.role === "superadmin";

  // Lock teacher subject if assigned
  const teacherSubject = (user as unknown as Record<string, string[]>)?.subjectIds?.[0] || "";

  const [data, setData] = useState<FormData>({
    title: "",
    description: "",
    board: "CBSE",
    grade: "6",
    section: "Section A",
    subjectId: teacherSubject || "Science",
    level: "1",
    duration: 45,
    passingMarks: 40,
    selectionMode: "manual",
    maxQuestions: 10,
    customTotalMarks: 100,
    selectedQuestionIds: [],
  });

  const [excludePreviouslyUsed, setExcludePreviouslyUsed] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (teacherSubject && !isSuperadmin) {
      setData(prev => ({ ...prev, subjectId: teacherSubject }));
    }
  }, [teacherSubject, isSuperadmin]);

  const { data: allQuestions = [] } = useQuestions(data.subjectId);
  const { mutateAsync: createAssessment, isPending } = useCreateAssessment();

  const availableSubjects = GRADE_SUBJECTS[data.grade] || ["Science"];

  // Question Bank Versioning (Point 3)
  const [availableVersions, setAvailableVersions] = useState<import("@/types").QuestionBankVersion[]>([]);
  const [selectedVersionIds, setSelectedVersionIds] = useState<string[]>([]);

  useEffect(() => {
    async function loadVersions() {
      try {
        const { getQuestionBankVersions } = await import("@/services/question-version.service");
        const list = await getQuestionBankVersions(data.subjectId, data.grade);
        setAvailableVersions(list);
        // By default select all active versions
        setSelectedVersionIds(list.filter(v => v.status === "active").map(v => v.id));
      } catch (err) {
        console.error("Failed to load question bank versions:", err);
      }
    }
    loadVersions();
  }, [data.subjectId, data.grade]);

  const toggleVersionSelection = (vId: string) => {
    setSelectedVersionIds((prev) =>
      prev.includes(vId) ? prev.filter((id) => id !== vId) : [...prev, vId]
    );
  };

  // Filter questions matching exact Board, Grade, Section, Subject AND Level AND Selected Versions
  const filteredQuestions = useMemo(() => {
    const activeSelectedVersions = availableVersions.filter((v) => selectedVersionIds.includes(v.id));
    const versionAllowedQuestionIds = new Set<string>();

    if (activeSelectedVersions.length > 0) {
      activeSelectedVersions.forEach((v) => (v.questionIds || []).forEach((qId) => versionAllowedQuestionIds.add(qId)));
    }

    return allQuestions.filter((q) => {
      if (q.board && q.board !== data.board) return false;
      if (q.grade && q.grade !== data.grade) return false;
      if (q.section && q.section !== data.section) return false;
      if (String(q.difficulty) !== data.level) return false;
      if (versionAllowedQuestionIds.size > 0 && !versionAllowedQuestionIds.has(q.id)) return false;
      return true;
    });
  }, [allQuestions, data.board, data.grade, data.section, data.level, availableVersions, selectedVersionIds]);

  const update = <K extends keyof FormData>(key: K, value: FormData[K]) => {
    setData((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "grade" && !teacherSubject) {
        const subjects = GRADE_SUBJECTS[value as string] || [];
        if (!subjects.includes(next.subjectId)) {
          next.subjectId = subjects[0] || "";
        }
      }
      return next;
    });
  };

  const toggleQuestionSelection = (qId: string) => {
    setData(prev => {
      const isSelected = prev.selectedQuestionIds.includes(qId);
      const newIds = isSelected
        ? prev.selectedQuestionIds.filter(id => id !== qId)
        : [...prev.selectedQuestionIds, qId];
      return { ...prev, selectedQuestionIds: newIds, maxQuestions: newIds.length };
    });
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!data.title.trim()) errs.title = "Assessment title is required";
    if (!data.subjectId) errs.subjectId = "Subject is required";
    if (data.duration < 5) errs.duration = "Duration must be at least 5 minutes";

    if (data.selectionMode !== "manual") {
      if (data.maxQuestions < 1) errs.maxQuestions = "At least 1 question is required";
      if (data.maxQuestions > filteredQuestions.length) {
        errs.maxQuestions = `Only ${filteredQuestions.length} questions available for Level ${data.level} in selected versions`;
      }
    } else {
      if (data.selectedQuestionIds.length < 1) {
        errs.maxQuestions = "Please manually select at least 1 question";
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    let finalQuestionIds = data.selectedQuestionIds;
    if (data.selectionMode === "smart") {
      const { generateBlueprintExamPaper } = await import("@/services/blueprint.service");
      const result = generateBlueprintExamPaper(allQuestions, {
        board: data.board,
        academicSession: "2026-27",
        grade: data.grade,
        section: data.section,
        subjectId: data.subjectId,
        totalQuestions: data.maxQuestions,
        totalMarks: data.customTotalMarks,
        durationMinutes: data.duration,
        passingMarks: data.passingMarks,
        negativeMarking: true,
        chapterDistribution: {},
        levelDistribution: {
          level1Pct: data.level === "1" ? 100 : 0,
          level2Pct: data.level === "2" ? 100 : 0,
          level3Pct: data.level === "3" ? 100 : 0,
        },
      });

      if (!result.isValid) {
        setErrors({ maxQuestions: result.errors[0] || "Insufficient questions in Question Bank for Blueprint criteria." });
        return;
      }
      finalQuestionIds = result.selectedQuestionIds;
    } else if (data.selectionMode !== "manual") {
      const { selectQuestionsIntelligently } = await import("@/services/exam-selection.service");
      finalQuestionIds = await selectQuestionsIntelligently({
        questions: filteredQuestions,
        count: data.maxQuestions,
        mode: data.selectionMode,
        targetLevel: data.level,
        manualQuestionIds: data.selectedQuestionIds,
      });
    }

    const selectedVersionNames = availableVersions
      .filter((v) => selectedVersionIds.includes(v.id))
      .map((v) => `${v.versionName} (${v.questionCount} Qs)`);

    try {
      const examId = await createAssessment({
        title: data.title,
        description: data.description,
        status: "published" as ExamStatus,
        duration: data.duration,
        totalMarks: data.customTotalMarks || (finalQuestionIds.length * 4),
        questionIds: finalQuestionIds,
        versionIds: selectedVersionIds,
        versionNames: selectedVersionNames,
        subjectIds: [data.subjectId],
        classIds: [data.grade],
        passingMarks: data.passingMarks,
        level: (Number(data.level) || 1) as 1 | 2 | 3,
        instructions: `Level ${data.level} assessment for Class ${data.grade}. Answer all questions within ${data.duration} minutes.`,
        negativeMarking: true,
        negativeMarkValue: 1,
        shuffleQuestions: true,
        shuffleOptions: true,
        difficultyMix: {
          level1: data.level === "1" ? 100 : 0,
          level2: data.level === "2" ? 100 : 0,
          level3: data.level === "3" ? 100 : 0,
        },
        createdBy: user?.uid || "teacher",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      // Audit Log Event
      const { logAuditEvent } = await import("@/services/audit-log.service");
      logAuditEvent({
        userId: user?.uid || "teacher",
        userName: user?.name || "Teacher",
        userRole: user?.role || "teacher",
        action: "exam_create",
        target: `Exam: ${data.title}`,
        metadata: {
          examId,
          level: data.level,
          questionCount: finalQuestionIds.length,
          grade: data.grade,
          subject: data.subjectId,
        },
      });

      router.push(ROUTES.TEACHER.EXAMS);
    } catch (err) {
      console.error("Publish assessment error:", err);
      setErrors({ publish: "Failed to publish assessment. Please try again." });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={ROUTES.TEACHER.EXAMS}>
          <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Create New Exam</h1>
          <p className="text-sm text-slate-500 mt-1">Configure and publish an exam for your class</p>
        </div>
      </div>

      <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
        <CardContent className="p-8">
          <form onSubmit={handlePublish} className="space-y-6">

            <div className="space-y-2">
              <Label htmlFor="title">Assessment Title *</Label>
              <Input
                id="title"
                placeholder="e.g. Grade 6 Science Level 1 Mock Exam"
                value={data.title}
                onChange={(e) => update("title", e.target.value)}
                className={cn("h-11 rounded-2xl bg-white border-slate-200", errors.title && "border-rose-500")}
              />
              {errors.title && <p className="text-xs text-rose-600 font-bold">{errors.title}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description & Instructions</Label>
              <Textarea
                id="description"
                placeholder="Provide instructions or overview for students..."
                value={data.description}
                onChange={(e) => update("description", e.target.value)}
                className="rounded-2xl bg-white border-slate-200 min-h-[80px]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="board">Board</Label>
                <Select value={data.board} onValueChange={(v) => update("board", v)}>
                  <SelectTrigger className="h-11 rounded-2xl bg-white border-slate-200">
                    <SelectValue placeholder="Board" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CBSE">CBSE</SelectItem>
                    <SelectItem value="ICSE">ICSE</SelectItem>
                    <SelectItem value="IB">IB</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="grade">Class (Grade)</Label>
                <Select value={data.grade} onValueChange={(v) => update("grade", v)}>
                  <SelectTrigger className="h-11 rounded-2xl bg-white border-slate-200">
                    <SelectValue placeholder="Class" />
                  </SelectTrigger>
                  <SelectContent>
                    {["6", "7", "8", "9", "10", "11", "12"].map((g) => (
                      <SelectItem key={g} value={g}>Class {g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="section">Section</Label>
                <Select value={data.section} onValueChange={(v) => update("section", v)}>
                  <SelectTrigger className="h-11 rounded-2xl bg-white border-slate-200">
                    <SelectValue placeholder="Section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Section A">Section A</SelectItem>
                    <SelectItem value="Section B">Section B</SelectItem>
                    <SelectItem value="Section Alpha">Section Alpha</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="subject" className="flex items-center gap-1">
                  Subject {teacherSubject && !isSuperadmin && <Lock className="h-3 w-3 text-slate-400" />}
                </Label>
                {teacherSubject && !isSuperadmin ? (
                  <Input
                    value={data.subjectId}
                    disabled
                    className="h-11 rounded-2xl bg-slate-50 border-slate-200 font-bold text-slate-700"
                  />
                ) : (
                  <Select value={data.subjectId} onValueChange={(v) => update("subjectId", v)}>
                    <SelectTrigger className={cn("h-11 rounded-2xl bg-white border-slate-200", errors.subjectId && "border-rose-500")}>
                      <SelectValue placeholder="Subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSubjects.map((sub) => (
                        <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {errors.subjectId && <p className="text-xs text-rose-600 font-bold">{errors.subjectId}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="level">Exam Difficulty Level *</Label>
                <Select value={data.level} onValueChange={(v) => update("level", v as "1" | "2" | "3")}>
                  <SelectTrigger className="h-11 rounded-2xl bg-white border-slate-200 font-bold">
                    <SelectValue placeholder="Select Level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Level 1 (Easy / Foundation)</SelectItem>
                    <SelectItem value="2">Level 2 (Medium / Application)</SelectItem>
                    <SelectItem value="3">Level 3 (Hard / Advanced)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-slate-400">Strictly single level per exam.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="duration">Duration (Minutes)</Label>
                <Input
                  type="number"
                  id="duration"
                  min={5}
                  max={180}
                  value={data.duration}
                  onChange={(e) => update("duration", parseInt(e.target.value) || 30)}
                  className="h-11 rounded-2xl bg-white border-slate-200 font-mono text-sm font-bold"
                />
                {errors.duration && <p className="text-xs text-rose-600 font-bold">{errors.duration}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="customTotalMarks">Total Exam Marks (1 – ∞) *</Label>
                <Input
                  type="number"
                  id="customTotalMarks"
                  min={1}
                  max={10000}
                  value={data.customTotalMarks}
                  onChange={(e) => update("customTotalMarks", Math.max(1, parseInt(e.target.value) || 100))}
                  className="h-11 rounded-2xl bg-white border-slate-200 font-mono text-sm font-bold text-indigo-700"
                />
                <p className="text-[11px] text-slate-400">Configurable (e.g. 50, 100, 300, 500).</p>
              </div>

              <div className="space-y-2 flex flex-col justify-end pb-1">
                <p className="text-xs font-bold text-slate-600">
                  Available Questions for Level {data.level}:
                </p>
                <p className="text-2xl font-black text-indigo-600 font-display">
                  {filteredQuestions.length} Questions
                </p>
              </div>
            </div>

            {/* ─── Question Bank Versions Section (Checkboxes) ─── */}
            <div className="space-y-3 p-5 rounded-2xl bg-indigo-50/50 border border-indigo-100">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-indigo-950 font-display flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-indigo-600" /> Question Bank Versions (Source Controlled)
                  </h3>
                  <p className="text-xs text-indigo-700 mt-0.5">
                    Select one or more question bank versions to source exam questions from:
                  </p>
                </div>
                <Badge className="bg-indigo-600 text-white font-extrabold text-[10px]">
                  {selectedVersionIds.length} Versions Selected
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
                {availableVersions.length > 0 ? (
                  availableVersions.map((ver) => {
                    const isChecked = selectedVersionIds.includes(ver.id);
                    return (
                      <label
                        key={ver.id}
                        onClick={() => toggleVersionSelection(ver.id)}
                        className={cn(
                          "p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 text-xs",
                          isChecked
                            ? "bg-white border-indigo-600 shadow-xs ring-2 ring-indigo-500/20"
                            : "bg-white/60 border-slate-200 opacity-60 hover:opacity-100"
                        )}
                      >
                        <div className="space-y-0.5">
                          <span className="font-extrabold text-slate-900 block">{ver.versionName}</span>
                          <span className="text-[10px] text-slate-500 font-mono block">
                            {ver.questionCount} Qs · {ver.board || "CBSE"} · Class {ver.grade || "6"}
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="h-4 w-4 accent-indigo-600 rounded cursor-pointer"
                        />
                      </label>
                    );
                  })
                ) : (
                  <div className="p-3 bg-white rounded-xl border border-slate-200 text-xs text-slate-500 col-span-full">
                    Version 1 – Default Active Question Bank ({data.subjectId})
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <Label>Question Selection Mode *</Label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => update("selectionMode", "manual")}
                  className={cn(
                    "rounded-2xl border-2 p-4 text-left transition-all flex flex-col justify-between gap-2",
                    data.selectionMode === "manual"
                      ? "border-indigo-600 bg-indigo-50/60 shadow-xs"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Hand className={cn("h-5 w-5", data.selectionMode === "manual" ? "text-indigo-600" : "text-slate-400")} />
                    <p className="font-extrabold text-sm text-slate-900">1. Manual</p>
                  </div>
                  <p className="text-xs text-slate-500">Pick every question manually from the question bank.</p>
                </button>

                <button
                  type="button"
                  onClick={() => update("selectionMode", "random_balanced")}
                  className={cn(
                    "rounded-2xl border-2 p-4 text-left transition-all flex flex-col justify-between gap-2",
                    data.selectionMode === "random_balanced"
                      ? "border-indigo-600 bg-indigo-50/60 shadow-xs"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <RefreshCw className={cn("h-5 w-5", data.selectionMode === "random_balanced" ? "text-indigo-600" : "text-slate-400")} />
                    <p className="font-extrabold text-sm text-slate-900">2. Random Balanced</p>
                  </div>
                  <p className="text-xs text-slate-500">Balanced chapter & topic coverage with zero duplicates.</p>
                </button>

                <button
                  type="button"
                  onClick={() => update("selectionMode", "smart")}
                  className={cn(
                    "rounded-2xl border-2 p-4 text-left transition-all flex flex-col justify-between gap-2",
                    data.selectionMode === "smart"
                      ? "border-purple-600 bg-purple-50/60 shadow-xs ring-1 ring-purple-500/20"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className={cn("h-5 w-5", data.selectionMode === "smart" ? "text-purple-600" : "text-slate-400")} />
                    <p className="font-extrabold text-sm text-slate-900">3. Smart AI Selection</p>
                  </div>
                  <p className="text-xs text-slate-500">Prioritizes high-quality, unused questions & syllabus coverage.</p>
                </button>
              </div>
            </div>

            {data.selectionMode !== "manual" && (
              <div className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <Label htmlFor="max-questions">Number of Questions to Pick</Label>
                <Input
                  type="number"
                  id="max-questions"
                  min={1}
                  max={filteredQuestions.length || 1}
                  value={data.maxQuestions}
                  onChange={(e) => update("maxQuestions", parseInt(e.target.value) || 0)}
                  className="h-11 rounded-2xl bg-white border-slate-200 font-mono text-sm font-bold"
                />
                {errors.maxQuestions && <p className="text-xs text-rose-600 font-bold">{errors.maxQuestions}</p>}
                <p className="text-xs text-slate-500">
                  {data.selectionMode === "smart"
                    ? `Smart AI will select ${data.maxQuestions} top-ranked unused Level ${data.level} questions out of ${filteredQuestions.length} available.`
                    : `Will pick ${data.maxQuestions} balanced Level ${data.level} questions out of ${filteredQuestions.length} available.`}
                </p>
              </div>
            )}

            {data.selectionMode === "manual" && (
              <div className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <Label>Manually Select Questions</Label>
                  <Badge variant="outline" className="bg-indigo-50 text-indigo-700 font-bold">
                    {data.selectedQuestionIds.length} Selected
                  </Badge>
                </div>
                {errors.maxQuestions && <p className="text-xs text-rose-600 font-bold">{errors.maxQuestions}</p>}

                <div className="max-h-64 overflow-y-auto space-y-2 pr-2">
                  {filteredQuestions.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-4">
                      No Level {data.level} questions match your selected Board, Grade, and Subject.
                    </p>
                  ) : (
                    filteredQuestions.map((q) => (
                      <div
                        key={q.id}
                        className={cn(
                          "flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all",
                          data.selectedQuestionIds.includes(q.id)
                            ? "border-indigo-500 bg-indigo-50/50"
                            : "border-slate-200 bg-white hover:border-indigo-300"
                        )}
                        onClick={() => toggleQuestionSelection(q.id)}
                      >
                        <div className="mt-0.5">
                          {data.selectedQuestionIds.includes(q.id) ? (
                            <CheckCircle2 className="h-5 w-5 text-indigo-600" />
                          ) : (
                            <div className="h-5 w-5 rounded-full border-2 border-slate-300" />
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-bold text-slate-800 line-clamp-2">{q.questionText}</p>
                          <div className="flex gap-2 mt-1">
                            <Badge className="bg-slate-100 text-slate-600 text-[10px] py-0">{q.chapterId || "General"}</Badge>
                            <Badge className="bg-amber-50 text-amber-700 text-[10px] py-0">Level {q.difficulty}</Badge>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {errors.publish && (
              <p className="text-xs font-bold text-rose-600 p-3 rounded-xl bg-rose-50 border border-rose-200">{errors.publish}</p>
            )}

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <Button
                type="submit"
                disabled={isPending || filteredQuestions.length === 0}
                className="h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-8 shadow-md disabled:opacity-50"
              >
                {isPending ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 size={18} className="mr-2" /> Publish Assessment
                  </>
                )}
              </Button>
            </div>

          </form>
        </CardContent>
      </Card>
    </div>
  );
}
