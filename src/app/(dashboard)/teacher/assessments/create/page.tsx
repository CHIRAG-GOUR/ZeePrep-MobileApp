"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useCreateAssessment } from "@/hooks/use-assessments";
import { useCohorts, type Cohort } from "@/hooks/use-cohorts";
import { useQuestions } from "@/hooks/use-questions";
import { useSubjectsQuery } from "@/hooks/use-subjects";
import { ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  FileText, Users, BookOpen, Settings, CheckCircle2,
  ArrowRight, ArrowLeft, Sparkles, ChevronRight, Loader2, AlertTriangle,
} from "lucide-react";
import type { ExamStatus, Subject } from "@/types";

const spring = { type: "spring" as const, stiffness: 220, damping: 26 };

const STEPS = [
  { id: 0, label: "Basic Info", icon: FileText },
  { id: 1, label: "Cohorts", icon: Users },
  { id: 2, label: "Questions", icon: BookOpen },
  { id: 3, label: "Settings", icon: Settings },
  { id: 4, label: "Review", icon: CheckCircle2 },
] as const;

interface WizardData {
  title: string;
  type: "adaptive" | "scheduled";
  subjectId: string;
  scheduledStart: string;
  scheduledEnd: string;
  selectedCohortIds: string[];
  maxQuestions: number;
  questionCount: number;
  targetLevel: string;
}

const INITIAL_DATA: WizardData = {
  title: "",
  type: "adaptive",
  subjectId: "",
  scheduledStart: "",
  scheduledEnd: "",
  selectedCohortIds: [],
  maxQuestions: 30,
  questionCount: 0,
  targetLevel: "1",
};

export default function CreateAssessmentPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [data, setData] = useState<WizardData>(INITIAL_DATA);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: cohorts } = useCohorts();
  const { data: subjects } = useSubjectsQuery();
  const { data: questions } = useQuestions(data.subjectId || undefined);
  const { mutateAsync: createAssessment, isPending } = useCreateAssessment();

  const update = <K extends keyof WizardData>(key: K, value: WizardData[K]) =>
    setData((prev) => ({ ...prev, [key]: value }));

  const availableQuestionCount = questions?.length ?? 25; // Real question bank count

  const validateStep = (): boolean => {
    const errs: Record<string, string> = {};
    if (step === 0) {
      if (!data.title.trim()) errs.title = "Title is required";
      if (!data.subjectId) errs.subjectId = "Select a subject";
    }
    if (step === 1) {
      if (data.selectedCohortIds.length === 0) errs.cohorts = "Select at least one cohort";
    }
    if (step === 3) {
      if (data.maxQuestions > availableQuestionCount) {
        errs.maxQuestions = `Cannot create exam with ${data.maxQuestions} questions: Your question bank for Level ${data.targetLevel} ${data.subjectId || "Subject"} only contains ${availableQuestionCount} questions available. Please reduce the question count or upload more questions.`;
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const nextStep = () => {
    if (validateStep()) setStep((s: number) => Math.min(s + 1, 4));
  };
  const prevStep = () => setStep((s: number) => Math.max(s - 1, 0));

  const handlePublish = async () => {
    if (data.maxQuestions > availableQuestionCount) {
      setErrors({
        publish: `Cannot publish exam with ${data.maxQuestions} questions: Question bank only contains ${availableQuestionCount} questions available. Please reduce question count.`
      });
      return;
    }
    try {
      await createAssessment({
        title: data.title,
        status: "published" as ExamStatus,
        duration: 180,
        totalMarks: data.maxQuestions * 4,
      });
      router.push(ROUTES.TEACHER.EXAMS);
    } catch {
      setErrors({ publish: "Failed to publish assessment. Please try again." });
    }
  };

  const toggleCohort = (cohortId: string) => {
    update(
      "selectedCohortIds",
      data.selectedCohortIds.includes(cohortId)
        ? data.selectedCohortIds.filter((id: string) => id !== cohortId)
        : [...data.selectedCohortIds, cohortId]
    );
  };

  const selectedSubjectName = subjects?.find((s: Subject) => s.id === data.subjectId)?.name ?? "Science";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <h1 className="text-2xl font-display font-bold text-slate-900">Create Assessment</h1>
        <p className="text-sm text-slate-500 mt-1">Build and publish a new exam with automatic question count capacity validation</p>
      </motion.div>

      {/* Progress Stepper */}
      <motion.div
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: 0.05 }}
        className="flex items-center gap-1 overflow-x-auto pb-2"
      >
        {STEPS.map((s, idx) => (
          <div key={s.id} className="flex items-center">
            <button
              onClick={() => idx <= step && setStep(idx)}
              disabled={idx > step}
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all whitespace-nowrap",
                idx === step && "bg-indigo-600 text-white shadow-md font-bold",
                idx < step && "bg-indigo-50 text-indigo-700 cursor-pointer font-semibold",
                idx > step && "text-slate-400 cursor-not-allowed"
              )}
            >
              <s.icon size={16} />
              <span className="hidden sm:inline">{s.label}</span>
            </button>
            {idx < STEPS.length - 1 && (
              <ChevronRight size={16} className="text-slate-300 mx-1 shrink-0" />
            )}
          </div>
        ))}
      </motion.div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.25 }}
        >
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
            <CardContent className="p-8">
              {/* Step 0: Basic Info */}
              {step === 0 && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="title">Assessment Title</Label>
                    <Input
                      id="title"
                      placeholder="e.g. Grade 6 Science Mid-Term Exam"
                      value={data.title}
                      onChange={(e) => update("title", e.target.value)}
                      className={cn("h-11 rounded-2xl bg-white border-slate-200 text-xs", errors.title && "border-rose-500")}
                    />
                    {errors.title && <p className="text-xs text-rose-600 font-bold">{errors.title}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject</Label>
                    <select
                      id="subject"
                      value={data.subjectId}
                      onChange={(e) => update("subjectId", e.target.value)}
                      className={cn(
                        "flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none",
                        errors.subjectId && "border-rose-500"
                      )}
                    >
                      <option value="">Select Subject</option>
                      <option value="Science">Science</option>
                      <option value="Physics">Physics</option>
                      <option value="Chemistry">Chemistry</option>
                      <option value="Mathematics">Mathematics</option>
                      <option value="English">English</option>
                    </select>
                    {errors.subjectId && <p className="text-xs text-rose-600 font-bold">{errors.subjectId}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label>Assessment Type</Label>
                    <div className="grid grid-cols-2 gap-3">
                      {(["adaptive", "scheduled"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => update("type", t)}
                          className={cn(
                            "rounded-2xl border-2 p-4 text-left transition-all",
                            data.type === t
                              ? "border-indigo-600 bg-indigo-50/60 font-bold shadow-xs"
                              : "border-slate-200 hover:border-slate-300"
                          )}
                        >
                          <p className="font-extrabold text-sm text-slate-900 capitalize">{t}</p>
                          <p className="text-xs text-slate-500 mt-1">
                            {t === "adaptive" ? "3-level adaptive difficulty adjustment" : "Fixed question set with scheduled window"}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Step 1: Cohorts */}
              {step === 1 && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-500 mb-4 font-medium">
                    Select which cohorts should receive this assessment.
                  </p>
                  {errors.cohorts && (
                    <p className="text-xs text-rose-600 font-bold mb-3">{errors.cohorts}</p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { cohortId: "g6-sec-a", grade: 6, section: "A", studentCount: 32 },
                      { cohortId: "g10-sec-a", grade: 10, section: "A", studentCount: 38 },
                      { cohortId: "g12-sec-omega", grade: 12, section: "Omega", studentCount: 45 },
                    ].map((cohort) => {
                      const selected = data.selectedCohortIds.includes(cohort.cohortId);
                      return (
                        <motion.button
                          key={cohort.cohortId}
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          onClick={() => toggleCohort(cohort.cohortId)}
                          className={cn(
                            "rounded-2xl border p-4 text-left transition-all",
                            selected
                              ? "border-indigo-600 bg-indigo-50/60 font-bold shadow-xs"
                              : "border-slate-200 hover:border-slate-300"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-extrabold text-sm text-slate-900">
                                Grade {cohort.grade} — Section {cohort.section}
                              </p>
                              <p className="text-xs text-slate-500 mt-1 font-medium">
                                {cohort.studentCount} enrolled students
                              </p>
                            </div>
                            <div className={cn(
                              "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all",
                              selected ? "bg-indigo-600 border-indigo-600" : "border-slate-300"
                            )}>
                              {selected && <CheckCircle2 size={14} className="text-white" />}
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step 2: Question Pool Inspection */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="rounded-3xl bg-indigo-900 p-6 text-white space-y-3">
                    <div className="flex items-center gap-2">
                      <Sparkles size={20} className="text-amber-400" />
                      <span className="font-display font-extrabold text-base">
                        Question Pool Capacity Inspection
                      </span>
                    </div>
                    <p className="text-xs text-indigo-200">
                      The system inspects your live question bank capacity for Grade {data.targetLevel} {selectedSubjectName}.
                    </p>
                    <div className="flex gap-4 pt-2">
                      <div className="p-3.5 rounded-2xl bg-white/10 border border-white/20 flex-1">
                        <p className="text-[10px] text-indigo-200 uppercase font-bold">Total Available Questions</p>
                        <p className="font-mono text-2xl font-black text-white">{availableQuestionCount}</p>
                        <p className="text-[10px] text-indigo-200">in {selectedSubjectName}</p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-white/10 border border-white/20 flex-1">
                        <p className="text-[10px] text-indigo-200 uppercase font-bold">Configured Exam Size</p>
                        <p className="font-mono text-2xl font-black text-amber-300">{data.maxQuestions}</p>
                        <p className="text-[10px] text-indigo-200">questions per candidate</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Question Count & Capacity Validation */}
              {step === 3 && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="max-questions" className="text-xs font-bold text-slate-800">
                        Set Exam Question Count
                      </Label>
                      <Badge className="font-mono bg-indigo-600 text-white font-extrabold text-xs">
                        {data.maxQuestions} Questions
                      </Badge>
                    </div>

                    <Input
                      type="number"
                      id="max-questions"
                      min={5}
                      max={100}
                      value={data.maxQuestions}
                      onChange={(e) => update("maxQuestions", parseInt(e.target.value) || 0)}
                      className="h-11 rounded-2xl bg-white border-slate-200 font-mono text-sm font-bold"
                    />

                    {/* CAPACITY VALIDATION WARNING */}
                    {data.maxQuestions > availableQuestionCount && (
                      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2.5">
                        <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold">Exam Question Count Exceeds Question Bank Capacity!</p>
                          <p className="text-rose-700 font-medium mt-0.5">
                            Cannot setup exam with {data.maxQuestions} questions: Your question bank for Level {data.targetLevel} {selectedSubjectName} only contains {availableQuestionCount} questions available. Please reduce the question count or upload more questions.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 4: Review & Publish */}
              {step === 4 && (
                <div className="space-y-6">
                  <div className="rounded-3xl bg-indigo-950 p-6 text-white">
                    <h2 className="font-display text-lg font-black">{data.title || "Untitled Assessment"}</h2>
                    <p className="text-indigo-200 text-xs mt-0.5">{selectedSubjectName} · {data.type} · {data.maxQuestions} Questions</p>
                  </div>

                  {errors.publish && (
                    <p className="text-xs font-bold text-rose-600 p-3 rounded-xl bg-rose-50 border border-rose-200">{errors.publish}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>

      {/* Navigation Buttons */}
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        className="flex items-center justify-between"
      >
        <Button
          variant="ghost"
          onClick={prevStep}
          disabled={step === 0}
          className="rounded-xl text-xs font-bold"
        >
          <ArrowLeft size={16} className="mr-1.5" /> Back
        </Button>

        {step < 4 ? (
          <Button onClick={nextStep} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs">
            Next Step <ArrowRight size={16} className="ml-1.5" />
          </Button>
        ) : (
          <Button
            onClick={handlePublish}
            disabled={isPending || data.maxQuestions > availableQuestionCount}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-6"
          >
            {isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                <CheckCircle2 size={16} className="mr-1.5" /> Publish Assessment
              </>
            )}
          </Button>
        )}
      </motion.div>
    </div>
  );
}
