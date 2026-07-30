"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { getDocument, COLLECTIONS, queryDocuments, where } from "@/lib/firestore";
import { saveTestResult } from "@/services/analytics.service";
import { convertSeedToQuestions, GRADE_6_SCIENCE_EXAM } from "@/lib/seed-data";
import type { Exam, Question, AnswerRecord, QuestionPaletteState, QuestionTelemetry } from "@/types";
import { cn } from "@/lib/utils";
import {
  Clock, ChevronLeft, ChevronRight, BookmarkPlus, RotateCcw, Send, AlertCircle,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function JEEExamPortalPage() {
  const params = useParams();
  const router = useRouter();
  const rawId = params?.id;
  const examId = Array.isArray(rawId) ? rawId[0] : rawId || "";
  const { user } = useAuthStore();
  const { setTestMode } = useUIStore();

  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answerMap, setAnswerMap] = useState<Record<string, AnswerRecord>>({});
  const [telemetryMap, setTelemetryMap] = useState<Record<string, QuestionTelemetry>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(45 * 60);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const questionStartTimeRef = useRef<number>(0);

  // Distraction-free layout
  useEffect(() => {
    setTestMode(true);
    return () => setTestMode(false);
  }, [setTestMode]);

  // Load exam and questions
  useEffect(() => {
    let unsubscribeExam = () => {};
    
    async function loadExamData() {
      try {
        setIsLoading(true);
        const studentUid = user?.uid || "student-g6-user";
        
        // 1. Check if already attempted
        const attempts = await queryDocuments<{ id: string }>(COLLECTIONS.EXAM_ATTEMPTS, [
          where("studentId", "==", studentUid),
          where("examId", "==", examId)
        ]);
        
        if (attempts.length > 0) {
          router.push(`/student/results/${attempts[0].id}`);
          return; // Stop loading exam
        }

        // 2. Load questions
        const fetchedQuestions = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, [
          where("status", "==", "active"),
        ]);
        setQuestions(fetchedQuestions.length > 0 ? fetchedQuestions : convertSeedToQuestions());

        // 3. Setup real-time Exam subscription
        const { subscribeToDocument } = await import("@/lib/firestore");
        
        let previousDuration = 0;
        let isFirstLoad = true;
        
        unsubscribeExam = subscribeToDocument<Exam>(
          COLLECTIONS.EXAMS, 
          examId, 
          (fetchedExam) => {
            const currentExam = fetchedExam || (GRADE_6_SCIENCE_EXAM as unknown as Exam);
            setExam(currentExam);
            
            const newDuration = currentExam.duration || 45;
            
            if (isFirstLoad) {
              previousDuration = newDuration;
              isFirstLoad = false;
              let initialSeconds = newDuration * 60;
              
              // Restore progress
              const savedState = localStorage.getItem(`exam_progress_${examId}`);
              if (savedState) {
                try {
                  const { answerMap: savedAnswerMap, telemetryMap: savedTelemetryMap, remainingSeconds: savedSeconds } = JSON.parse(savedState);
                  if (savedAnswerMap) setAnswerMap(savedAnswerMap);
                  if (savedTelemetryMap) setTelemetryMap(savedTelemetryMap);
                  if (typeof savedSeconds === 'number') initialSeconds = savedSeconds;
                } catch (e) {
                  console.error("Failed to restore progress", e);
                }
              }
              setRemainingSeconds(initialSeconds);
            } else {
              // The teacher updated the exam duration live! Adjust remaining time.
              if (newDuration !== previousDuration) {
                setRemainingSeconds(prev => {
                  const elapsed = (previousDuration * 60) - prev;
                  const adjustedRemaining = (newDuration * 60) - elapsed;
                  return adjustedRemaining > 0 ? adjustedRemaining : 0;
                });
                previousDuration = newDuration;
              }
            }
          }
        );
      } catch {
        setExam(GRADE_6_SCIENCE_EXAM as unknown as Exam);
        setQuestions(convertSeedToQuestions());
      } finally {
        setIsLoading(false);
      }
    }
    
    if (examId) loadExamData();
    
    return () => unsubscribeExam();
  }, [examId, router, user]);

  useEffect(() => {
    if (!examId || isLoading) return;
    localStorage.setItem(`exam_progress_${examId}`, JSON.stringify({
      answerMap,
      telemetryMap,
      remainingSeconds
    }));
  }, [answerMap, telemetryMap, remainingSeconds, examId, isLoading]);

  const handleFinalSubmit = useCallback(async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const answersArray = Object.values(answerMap);
      const totalMarks = answersArray.reduce((acc, a) => acc + a.marksAwarded, 0);
      const durationSecs = (exam?.duration || 45) * 60;
      const testTimeSpent = Math.max(10, durationSecs - remainingSeconds);
      const studentUid = user?.uid || "student-g6-user";

      const attemptId = await saveTestResult(
        studentUid,
        exam?.id || "exam-grade-6-science-001",
        totalMarks,
        answersArray,
        questions,
        testTimeSpent
      );

      localStorage.removeItem(`exam_progress_${examId}`);

      router.push(`/student/results/${attemptId}`);
    } catch (err) {
      console.error("Submit exam error:", err);
      const fallbackId = `attempt-${Date.now()}`;
      router.push(`/student/results/${fallbackId}`);
    } finally {
      setIsSubmitting(false);
    }
  }, [user, exam, answerMap, remainingSeconds, questions, router, isSubmitting, examId]);

  // Timer countdown
  useEffect(() => {
    if (remainingSeconds <= 0 && !isLoading && exam) {
      const timeout = setTimeout(() => {
        handleFinalSubmit();
      }, 0);
      return () => clearTimeout(timeout);
    }
    const timer = setInterval(() => setRemainingSeconds((s) => s > 0 ? s - 1 : 0), 1000);
    return () => clearInterval(timer);
  }, [remainingSeconds, handleFinalSubmit, isLoading, exam]);

  const recordTelemetry = useCallback(
    (questionId: string) => {
      const now = Date.now();
      const startTime = questionStartTimeRef.current || now;
      const duration = now - startTime;
      questionStartTimeRef.current = now;

      setTelemetryMap((prev) => {
        const existing = prev[questionId] || {
          questionId,
          timeSpentMs: 0,
          visitCount: 0,
          answerChanges: 0,
          idleTimeMs: 0,
          lastInteractionTimestamp: now,
        };

        return {
          ...prev,
          [questionId]: {
            ...existing,
            timeSpentMs: existing.timeSpentMs + duration,
            visitCount: existing.visitCount + 1,
            lastInteractionTimestamp: now,
          },
        };
      });
    },
    []
  );

  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    if (currentQuestion) {
      const ans = answerMap[currentQuestion.id]?.selectedAnswer;
      const optionValue = typeof ans === "string" ? ans : null;
      const timeout = setTimeout(() => {
        setSelectedOption(optionValue);
      }, 0);
      questionStartTimeRef.current = Date.now();
      return () => clearTimeout(timeout);
    }
  }, [currentIndex, currentQuestion, answerMap]);

  const handleSaveAndNext = useCallback((markedForReview = false) => {
    if (!currentQuestion) return;

    recordTelemetry(currentQuestion.id);

    let paletteState: QuestionPaletteState = "not_answered";
    let isCorrect = false;

    if (selectedOption) {
      isCorrect = selectedOption === currentQuestion.correctAnswer;
      paletteState = markedForReview ? "answered_marked" : "answered";
    } else if (markedForReview) {
      paletteState = "marked_review";
    }

    const now = Date.now();
    const answerRecord: AnswerRecord = {
      questionId: currentQuestion.id,
      selectedAnswer: selectedOption,
      isCorrect,
      marksAwarded: selectedOption
        ? isCorrect
          ? currentQuestion.marks
          : -currentQuestion.negativeMarks
        : 0,
      timeSpentMs: (telemetryMap[currentQuestion.id]?.timeSpentMs || 0) + (now - (questionStartTimeRef.current || now)),
      paletteState,
    };

    setAnswerMap((prev) => ({ ...prev, [currentQuestion.id]: answerRecord }));

    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  }, [currentQuestion, recordTelemetry, selectedOption, telemetryMap, currentIndex, questions.length]);

  const handleOptionSelect = useCallback((optionId: string) => {
    if (!currentQuestion) return;
    setSelectedOption(optionId);
    
    const isCorrect = optionId === currentQuestion.correctAnswer;
    const currentState = answerMap[currentQuestion.id]?.paletteState;
    const paletteState = (currentState === "marked_review" || currentState === "answered_marked") 
      ? "answered_marked" 
      : "answered";

    const now = Date.now();
    const answerRecord: AnswerRecord = {
      questionId: currentQuestion.id,
      selectedAnswer: optionId,
      isCorrect,
      marksAwarded: isCorrect ? currentQuestion.marks : -currentQuestion.negativeMarks,
      timeSpentMs: (telemetryMap[currentQuestion.id]?.timeSpentMs || 0) + (now - (questionStartTimeRef.current || now)),
      paletteState,
    };

    setAnswerMap((prev) => ({ ...prev, [currentQuestion.id]: answerRecord }));
  }, [currentQuestion, answerMap, telemetryMap]);

  const handleClearResponse = useCallback(() => {
    if (!currentQuestion) return;
    setSelectedOption(null);
    setAnswerMap((prev) => {
      const copy = { ...prev };
      delete copy[currentQuestion.id];
      return copy;
    });
  }, [currentQuestion]);

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h > 0 ? `${h}:` : ""}${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  if (isLoading || !currentQuestion) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 text-slate-900">
        <div className="text-center space-y-4">
          <div className="h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-mono text-sm tracking-wider text-slate-500 font-bold">Loading Test Portal...</p>
        </div>
      </div>
    );
  }

  const answeredCount = Object.values(answerMap).filter((a) => a.paletteState === "answered").length;
  const notAnsweredCount = Object.values(answerMap).filter((a) => a.paletteState === "not_answered").length;
  const markedReviewCount = Object.values(answerMap).filter((a) => a.paletteState === "marked_review").length;
  const answeredMarkedCount = Object.values(answerMap).filter((a) => a.paletteState === "answered_marked").length;
  const notVisitedCount = questions.length - Object.keys(answerMap).length;

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-100 text-slate-900 font-sans overflow-hidden">
      {/* Light White JEE-Style Header */}
      <header className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-white font-display shadow-sm">
            Z
          </div>
          <div>
            <h1 className="font-extrabold text-sm sm:text-base text-slate-900 font-display">
              {exam?.title || "Grade 6 Science Comprehensive Examination"}
            </h1>
            <p className="text-xs text-slate-500 font-semibold">
              Standard JEE Online Portal · Single Choice MCQ (+4, -1)
            </p>
          </div>
        </div>

        {/* Timer & Submit Button */}
        <div className="flex items-center gap-4">
          <div className={cn(
            "flex items-center gap-2 px-4 py-1.5 rounded-full font-mono font-bold text-sm border shadow-xs",
            remainingSeconds < 300 ? "bg-rose-50 text-rose-700 border-rose-300 animate-pulse" : "bg-slate-50 text-indigo-700 border-slate-200"
          )}>
            <Clock size={16} />
            <span>{formatTime(remainingSeconds)}</span>
          </div>

          <Button
            size="sm"
            onClick={() => setShowSubmitModal(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl shadow-sm text-xs px-4"
          >
            <Send size={14} className="mr-1.5" />
            Submit Test
          </Button>
        </div>
      </header>

      {/* Main Content Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Question Panel */}
        <div className="flex-1 flex flex-col justify-between p-6 overflow-y-auto bg-slate-50">
          <div className="max-w-4xl mx-auto w-full space-y-6">
            {/* Question Card Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <span className="font-mono text-lg font-black text-indigo-700">
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <Badge variant="outline" className="bg-indigo-50 border-indigo-200 text-indigo-800 font-extrabold text-xs">
                  Level {currentQuestion.difficulty}
                </Badge>
              </div>

              <div className="flex gap-2 text-xs font-mono font-bold">
                <span className="text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">+4 Marks</span>
                <span className="text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">-1 Mark</span>
              </div>
            </div>

            {/* Question Text */}
            <div className="p-6 bg-white rounded-3xl border border-slate-200 text-base sm:text-lg font-extrabold text-slate-900 leading-relaxed shadow-xs">
              {currentQuestion.questionText}
            </div>

            {/* Options List */}
            <div className="space-y-3 pt-1">
              {currentQuestion.options.map((option) => {
                const isSelected = selectedOption === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleOptionSelect(option.id)}
                    className={cn(
                      "w-full text-left p-4 rounded-2xl border-2 transition-all flex items-center gap-4 shadow-xs",
                      isSelected
                        ? "bg-indigo-50 border-indigo-600 text-indigo-950 font-extrabold"
                        : "bg-white border-slate-200 hover:border-slate-300 text-slate-800 font-medium"
                    )}
                  >
                    <div className={cn(
                      "h-8 w-8 rounded-xl font-bold flex items-center justify-center shrink-0 font-mono text-xs border",
                      isSelected ? "bg-indigo-600 text-white border-indigo-600 shadow-xs" : "bg-slate-100 border-slate-200 text-slate-600"
                    )}>
                      {option.id}
                    </div>
                    <span className="text-sm">{option.text}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Bar Footer */}
          <div className="max-w-4xl mx-auto w-full border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSaveAndNext(true)}
                className="rounded-2xl border-purple-300 text-purple-800 bg-purple-50 hover:bg-purple-100 font-bold text-xs"
              >
                <BookmarkPlus size={14} className="mr-1.5" />
                Mark for Review & Next
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearResponse}
                className="rounded-2xl text-slate-500 hover:text-slate-800 font-semibold text-xs"
              >
                <RotateCcw size={14} className="mr-1.5" />
                Clear Response
              </Button>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="rounded-2xl border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs"
              >
                <ChevronLeft size={16} className="mr-1" /> Previous
              </Button>

              <Button
                size="sm"
                onClick={() => handleSaveAndNext(false)}
                className="rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm"
              >
                Save & Next <ChevronRight size={16} className="ml-1" />
              </Button>
            </div>
          </div>
        </div>

        {/* Right Question Palette Panel */}
        <div className="w-80 border-l border-slate-200 bg-white p-5 flex flex-col justify-between shrink-0 shadow-xs">
          <div className="space-y-4">
            <h2 className="font-extrabold text-xs uppercase tracking-wider text-slate-500 font-display">
              Question Palette
            </h2>

            {/* State Count Legend */}
            <div className="grid grid-cols-2 gap-2 text-xs font-mono font-bold">
              <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                <span className="h-3 w-3 rounded-full bg-emerald-500" />
                <span className="text-slate-500">Answered:</span>
                <span className="font-black text-emerald-700 ml-auto">{answeredCount}</span>
              </div>
              <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                <span className="h-3 w-3 rounded-full bg-rose-500" />
                <span className="text-slate-500">Not Answered:</span>
                <span className="font-black text-rose-700 ml-auto">{notAnsweredCount}</span>
              </div>
              <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                <span className="h-3 w-3 rounded-full bg-purple-500" />
                <span className="text-slate-500">Marked:</span>
                <span className="font-black text-purple-700 ml-auto">{markedReviewCount}</span>
              </div>
              <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                <span className="h-3 w-3 rounded-full bg-slate-300" />
                <span className="text-slate-500">Not Visited:</span>
                <span className="font-black text-slate-600 ml-auto">{notVisitedCount}</span>
              </div>
            </div>

            {/* Palette Grid */}
            <div className="p-1">
              <div className="grid grid-cols-5 gap-2.5 max-h-96 overflow-y-auto p-1.5 rounded-2xl bg-slate-50/50 border border-slate-100">
                {questions.map((q, idx) => {
                  const state = answerMap[q.id]?.paletteState || "not_visited";
                  const isCurrent = idx === currentIndex;

                  return (
                    <button
                      key={q.id}
                      onClick={() => {
                        if (currentQuestion) recordTelemetry(currentQuestion.id);
                        setCurrentIndex(idx);
                      }}
                      className={cn(
                        "h-11 w-11 shrink-0 rounded-2xl font-display font-black text-xs flex items-center justify-center transition-all border relative shadow-2xs leading-none",
                        state === "answered" && "bg-emerald-600 text-white border-emerald-600",
                        state === "not_answered" && "bg-rose-600 text-white border-rose-600",
                        state === "marked_review" && "bg-purple-600 text-white border-purple-600 rounded-full",
                        state === "answered_marked" && "bg-purple-600 text-white border-purple-600 rounded-full ring-2 ring-emerald-500",
                        state === "not_visited" && "bg-white text-slate-700 border-slate-200 hover:bg-slate-100",
                        isCurrent && "ring-3 ring-indigo-600 border-indigo-600 shadow-md font-black"
                      )}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs text-slate-500 space-y-1">
            <p className="font-bold text-slate-800">Exam Instructions:</p>
            <p>• Green = Answered & Saved</p>
            <p>• Red = Visited & Unanswered</p>
            <p>• Purple Circle = Marked for Review</p>
          </div>
        </div>
      </div>

      {/* Confirmation Submit Modal */}
      <Dialog open={showSubmitModal} onOpenChange={setShowSubmitModal}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-extrabold font-display flex items-center gap-2 text-slate-900">
              <AlertCircle className="text-indigo-600" />
              Confirm Final Test Submission
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-xs mt-1">
              Your test response will be analyzed by ZeePrep Diagnostic Engine to generate your score report.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3 py-4 text-xs font-mono font-bold">
            <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200">
              <p className="text-emerald-800">Answered Questions</p>
              <p className="text-2xl font-black text-emerald-700 mt-1">{answeredCount + answeredMarkedCount}</p>
            </div>
            <div className="bg-rose-50 p-4 rounded-2xl border border-rose-200">
              <p className="text-rose-800">Unanswered Questions</p>
              <p className="text-2xl font-black text-rose-700 mt-1">{notAnsweredCount + notVisitedCount}</p>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowSubmitModal(false)} className="rounded-xl text-xs font-bold">
              Return to Exam
            </Button>
            <Button
              onClick={handleFinalSubmit}
              disabled={isSubmitting}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-1.5 shadow-md"
            >
              {isSubmitting ? "Processing Submission..." : "Confirm & Submit Test"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
