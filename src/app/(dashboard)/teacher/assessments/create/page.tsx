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
import { useCohorts } from "@/hooks/use-cohorts";
import { useQuestions } from "@/hooks/use-questions";
import { useSubjectsQuery } from "@/hooks/use-subjects";
import { ROUTES } from "@/lib/constants";
import { Timestamp } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import {
  FileText, Users, BookOpen, Settings, CheckCircle2,
  ArrowRight, ArrowLeft, Sparkles, ChevronRight, Loader2,
} from "lucide-react";
import type { AssessmentType, AssessmentStatus } from "@/types";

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
  type: AssessmentType;
  subjectId: string;
  scheduledStart: string;
  scheduledEnd: string;
  selectedCohortIds: string[];
  maxQuestions: number;
  questionCount: number;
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

  const validateStep = (): boolean => {
    const errs: Record<string, string> = {};
    if (step === 0) {
      if (!data.title.trim()) errs.title = "Title is required";
      if (!data.subjectId) errs.subjectId = "Select a subject";
    }
    if (step === 1) {
      if (data.selectedCohortIds.length === 0) errs.cohorts = "Select at least one cohort";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const nextStep = () => {
    if (validateStep()) setStep((s) => Math.min(s + 1, 4));
  };
  const prevStep = () => setStep((s) => Math.max(s - 1, 0));

  const handlePublish = async () => {
    try {
      await createAssessment({
        title: data.title,
        type: data.type,
        status: "published" as AssessmentStatus,
        subjectId: data.subjectId,
        cohortIds: data.selectedCohortIds,
        maxQuestions: data.maxQuestions,
        scheduledWindow: {
          start: data.scheduledStart ? Timestamp.fromDate(new Date(data.scheduledStart)) : Timestamp.now(),
          end: data.scheduledEnd ? Timestamp.fromDate(new Date(data.scheduledEnd)) : Timestamp.now(),
        },
      });
      router.push(ROUTES.TEACHER.ASSESSMENTS);
    } catch {
      setErrors({ publish: "Failed to publish assessment. Please try again." });
    }
  };

  const toggleCohort = (cohortId: string) => {
    update(
      "selectedCohortIds",
      data.selectedCohortIds.includes(cohortId)
        ? data.selectedCohortIds.filter((id) => id !== cohortId)
        : [...data.selectedCohortIds, cohortId]
    );
  };

  const selectedSubjectName = subjects?.find((s) => s.subjectId === data.subjectId)?.name ?? "";
  const availableQuestionCount = questions?.length ?? 0;

  return (
    <div className="max-w-[900px] mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <h1 className="text-2xl font-display font-bold text-text-on-light">Create Assessment</h1>
        <p className="text-sm text-text-on-light-muted mt-1">Build and publish a new test for your students</p>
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
                idx === step && "bg-ink-mid text-white shadow-md",
                idx < step && "bg-[rgba(6,78,59,0.08)] text-ink-deep cursor-pointer hover:bg-[rgba(6,78,59,0.12)]",
                idx > step && "text-text-on-light-muted cursor-not-allowed"
              )}
            >
              <s.icon size={16} />
              <span className="hidden sm:inline">{s.label}</span>
            </button>
            {idx < STEPS.length - 1 && (
              <ChevronRight size={16} className="text-text-on-light-muted mx-1 shrink-0" />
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
          <Card>
            <CardContent className="p-8">
              {/* Step 0: Basic Info */}
              {step === 0 && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="title">Assessment Title</Label>
                    <Input
                      id="title"
                      placeholder="e.g. Mathematics Mid-Term Exam"
                      value={data.title}
                      onChange={(e) => update("title", e.target.value)}
                      className={cn(errors.title && "border-accent-coral/50")}
                    />
                    {errors.title && <p className="text-xs text-accent-coral">{errors.title}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject</Label>
                    <select
                      id="subject"
                      value={data.subjectId}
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

                  <div className="space-y-2">
                    <Label>Assessment Type</Label>
                    <div className="grid grid-cols-2 gap-3">
                      {(["adaptive", "scheduled"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => update("type", t)}
                          className={cn(
                            "rounded-[16px] border-2 p-4 text-left transition-all",
                            data.type === t
                              ? "border-ink-mid bg-[rgba(6,78,59,0.06)]"
                              : "border-ink-mid/15 hover:border-ink-mid/30"
                          )}
                        >
                          <p className="font-semibold text-sm text-text-on-light capitalize">{t}</p>
                          <p className="text-xs text-text-on-light-muted mt-1">
                            {t === "adaptive" ? "IRT-based difficulty adjustment in real time" : "Fixed question set with scheduled availability"}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="start-date">Start Date</Label>
                      <Input
                        id="start-date"
                        type="datetime-local"
                        value={data.scheduledStart}
                        onChange={(e) => update("scheduledStart", e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="end-date">End Date</Label>
                      <Input
                        id="end-date"
                        type="datetime-local"
                        value={data.scheduledEnd}
                        onChange={(e) => update("scheduledEnd", e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 1: Cohorts */}
              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-text-on-light-muted mb-4">
                      Select which cohorts should receive this assessment. Students in selected cohorts will see it in their test list.
                    </p>
                    {errors.cohorts && (
                      <p className="text-xs text-accent-coral mb-3">{errors.cohorts}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {cohorts?.map((cohort) => {
                      const selected = data.selectedCohortIds.includes(cohort.cohortId);
                      return (
                        <motion.button
                          key={cohort.cohortId}
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          onClick={() => toggleCohort(cohort.cohortId)}
                          className={cn(
                            "rounded-[16px] border-2 p-4 text-left transition-all",
                            selected
                              ? "border-ink-mid bg-[rgba(6,78,59,0.06)]"
                              : "border-ink-mid/15 hover:border-ink-mid/30"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-semibold text-sm text-text-on-light">
                                Grade {cohort.grade} — Section {cohort.section}
                              </p>
                              <p className="text-xs text-text-on-light-muted mt-1">
                                {cohort.studentCount} students
                              </p>
                            </div>
                            <div className={cn(
                              "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all",
                              selected ? "bg-ink-mid border-ink-mid" : "border-ink-mid/20"
                            )}>
                              {selected && <CheckCircle2 size={14} className="text-white" />}
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                  {data.selectedCohortIds.length > 0 && (
                    <p className="text-xs text-ink-mid font-medium">
                      {data.selectedCohortIds.length} cohort{data.selectedCohortIds.length > 1 ? "s" : ""} selected ·{" "}
                      {cohorts?.filter((c) => data.selectedCohortIds.includes(c.cohortId)).reduce((s, c) => s + c.studentCount, 0)} total students
                    </p>
                  )}
                </div>
              )}

              {/* Step 2: Question Bank */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="rounded-[16px] bg-gradient-to-br from-ink-deep to-ink-mid p-6 text-white">
                    <div className="flex items-center gap-3 mb-3">
                      <Sparkles size={20} />
                      <span className="font-display font-semibold">
                        {data.type === "adaptive" ? "Adaptive Question Selection" : "Question Pool"}
                      </span>
                    </div>
                    <p className="text-sm text-white/70 mb-4">
                      {data.type === "adaptive"
                        ? "The IRT engine will automatically select questions based on student ability. Ensure the question bank has sufficient coverage across difficulty levels."
                        : "Questions will be randomly sampled from the available pool for each student."}
                    </p>
                    <div className="flex gap-4">
                      <div className="glass-dark p-3 !rounded-[12px] flex-1">
                        <p className="text-xs text-white/60">Available</p>
                        <p className="font-mono text-2xl font-bold">{availableQuestionCount}</p>
                        <p className="text-xs text-white/60">questions in {selectedSubjectName || "—"}</p>
                      </div>
                      <div className="glass-dark p-3 !rounded-[12px] flex-1">
                        <p className="text-xs text-white/60">Will Use</p>
                        <p className="font-mono text-2xl font-bold">{Math.min(data.maxQuestions, availableQuestionCount)}</p>
                        <p className="text-xs text-white/60">per student session</p>
                      </div>
                    </div>
                  </div>
                  {availableQuestionCount === 0 && (
                    <div className="rounded-[14px] bg-[rgba(212,160,23,0.1)] border border-accent-gold/20 p-4 text-sm text-text-on-light">
                      <p className="font-semibold">No questions found</p>
                      <p className="text-text-on-light-muted mt-1">
                        {data.subjectId ? `No questions exist for ${selectedSubjectName}. Upload questions first.` : "Select a subject in Step 1 to see available questions."}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Settings */}
              {step === 3 && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="max-questions">Maximum Questions per Session</Label>
                      <Badge variant="outline" className="font-mono">{data.maxQuestions}</Badge>
                    </div>
                    <input
                      type="range"
                      id="max-questions"
                      min={10}
                      max={50}
                      step={5}
                      value={data.maxQuestions}
                      onChange={(e) => update("maxQuestions", parseInt(e.target.value))}
                      className="w-full accent-[--ink-mid]"
                    />
                    <div className="flex justify-between text-[10px] text-text-on-light-muted">
                      <span>10 (Quick)</span>
                      <span>30 (Standard)</span>
                      <span>50 (Comprehensive)</span>
                    </div>
                  </div>

                  <div className="rounded-[16px] bg-white/40 border border-white/50 p-4">
                    <p className="text-xs font-semibold text-text-on-light-muted uppercase tracking-wider mb-3">Assessment Summary</p>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div><span className="text-text-on-light-muted">Type:</span> <span className="font-semibold capitalize">{data.type}</span></div>
                      <div><span className="text-text-on-light-muted">Questions:</span> <span className="font-semibold font-mono">{data.maxQuestions}</span></div>
                      <div><span className="text-text-on-light-muted">Bank size:</span> <span className="font-semibold font-mono">{availableQuestionCount}</span></div>
                      <div><span className="text-text-on-light-muted">Cohorts:</span> <span className="font-semibold">{data.selectedCohortIds.length}</span></div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 4: Review & Publish */}
              {step === 4 && (
                <div className="space-y-6">
                  <div className="rounded-[20px] bg-gradient-to-br from-ink-deep to-ink-mid p-6 text-white">
                    <h2 className="font-display text-xl font-bold mb-1">{data.title || "Untitled Assessment"}</h2>
                    <p className="text-white/60 text-sm">{selectedSubjectName} · {data.type} · {data.maxQuestions} questions</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="glass-warm p-4 !rounded-[14px] text-center">
                      <Users size={20} className="mx-auto mb-2 text-ink-mid" />
                      <p className="font-mono text-xl font-bold text-ink-deep">{data.selectedCohortIds.length}</p>
                      <p className="text-xs text-text-on-light-muted">Cohorts</p>
                    </div>
                    <div className="glass-warm p-4 !rounded-[14px] text-center">
                      <BookOpen size={20} className="mx-auto mb-2 text-ink-mid" />
                      <p className="font-mono text-xl font-bold text-ink-deep">{availableQuestionCount}</p>
                      <p className="text-xs text-text-on-light-muted">Question Pool</p>
                    </div>
                    <div className="glass-warm p-4 !rounded-[14px] text-center">
                      <Settings size={20} className="mx-auto mb-2 text-ink-mid" />
                      <p className="font-mono text-xl font-bold text-ink-deep">{data.maxQuestions}</p>
                      <p className="text-xs text-text-on-light-muted">Per Session</p>
                    </div>
                  </div>

                  {data.scheduledStart && (
                    <div className="text-sm text-text-on-light-muted">
                      <span className="font-semibold text-text-on-light">Window: </span>
                      {new Date(data.scheduledStart).toLocaleDateString()} — {data.scheduledEnd ? new Date(data.scheduledEnd).toLocaleDateString() : "Open-ended"}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {cohorts
                      ?.filter((c) => data.selectedCohortIds.includes(c.cohortId))
                      .map((c) => (
                        <Badge key={c.cohortId}>Grade {c.grade}{c.section} · {c.studentCount} students</Badge>
                      ))}
                  </div>

                  {errors.publish && (
                    <p className="text-sm text-accent-coral">{errors.publish}</p>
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
          className="rounded-full"
        >
          <ArrowLeft size={16} className="mr-2" />
          Back
        </Button>

        {step < 4 ? (
          <Button onClick={nextStep} className="rounded-full">
            Next
            <ArrowRight size={16} className="ml-2" />
          </Button>
        ) : (
          <Button
            onClick={handlePublish}
            disabled={isPending}
            className="rounded-full bg-gradient-to-r from-ink-deep to-ink-mid hover:from-ink-mid hover:to-ink-muted min-w-[160px]"
          >
            {isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                <CheckCircle2 size={16} className="mr-2" />
                Publish Assessment
              </>
            )}
          </Button>
        )}
      </motion.div>
    </div>
  );
}
