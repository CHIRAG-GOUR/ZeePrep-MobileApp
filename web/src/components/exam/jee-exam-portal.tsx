"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import { COLLECTIONS, getDocument, queryDocuments, where } from "@/lib/firestore";
import {
  startExamSession,
  autosaveExamSession,
  submitExamSession,
  remainingSecondsFor,
  ExamSessionError,
  type ExamProgress,
} from "@/lib/exam-session";
import type { Exam, Question, AnswerRecord, QuestionPaletteState, QuestionTelemetry } from "@/types";

/** Exams written by the website use `duration`; exams written by the mobile app use `durationMinutes`. */
function examDurationMinutes(exam: Exam | null): number {
  const e = (exam || {}) as unknown as { duration?: number; durationMinutes?: number };
  const v = Number(e.durationMinutes ?? e.duration);
  return Number.isFinite(v) && v > 0 ? v : 60;
}
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { cn } from "@/lib/utils";
import {
  Clock, ChevronLeft, ChevronRight, BookmarkPlus, RotateCcw, Send, AlertCircle, Maximize, Minimize, Loader2,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  saveOfflineExamAttempt,
  getOfflineExamAttempt,
  clearOfflineExamAttempt,
  registerNetworkSyncListener,
} from "@/lib/offline-exam-store";

export function JEEExamPortalPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryId = searchParams?.get("id");
  const rawId = queryId || params?.id;
  const examId = Array.isArray(rawId) ? rawId[0] : rawId || "";
  const { user } = useAuthStore();
  const { setTestMode } = useUIStore();

  const [hasStartedExam, setHasStartedExam] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isAlreadyAttempted, setIsAlreadyAttempted] = useState(false);
  const [existingAttemptId, setExistingAttemptId] = useState("");
  // Server attempt (examAttempts/{attemptId}) and its authoritative deadline.
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [deadlineAt, setDeadlineAt] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "offline">("idle");
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerMap, setAnswerMap] = useState<Record<string, AnswerRecord>>({});
  const [paletteStates, setPaletteStates] = useState<Record<string, QuestionPaletteState>>({});
  const [telemetryMap, setTelemetryMap] = useState<Record<string, QuestionTelemetry>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(45 * 60);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  // Offline Persistence & Network Status State
  const [isOffline, setIsOffline] = useState(false);
  const [tabViolations, setTabViolations] = useState(0);
  const [showTabWarningModal, setShowTabWarningModal] = useState(false);

  useEffect(() => {
    const cleanup = registerNetworkSyncListener(
      () => setIsOffline(false),
      () => setIsOffline(true)
    );
    return cleanup;
  }, []);

  // Save progress to IndexedDB on every answer change
  useEffect(() => {
    if (!hasStartedExam || !examId) return;
    const formattedAnswers: Record<string, string | string[]> = {};
    Object.entries(answerMap).forEach(([qId, ans]) => {
      formattedAnswers[qId] = ans.selectedAnswer || "";
    });

    saveOfflineExamAttempt({
      examId,
      attemptId: `att_${examId}_${user?.uid || "candidate"}`,
      answers: formattedAnswers,
      flaggedQuestions: Object.keys(paletteStates).filter((k) => paletteStates[k]?.includes("marked")),
      timeRemainingSeconds: remainingSeconds,
      lastUpdated: Date.now(),
      synced: !isOffline,
    });
  }, [answerMap, paletteStates, remainingSeconds, isOffline, hasStartedExam, examId, user?.uid]);

  const questionStartTimeRef = useRef<number>(0);

  // Toggle Fullscreen helper
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
      }
    }
  }, []);

  // Distraction-free layout
  useEffect(() => {
    setTestMode(true);
    return () => setTestMode(false);
  }, [setTestMode]);

  // Student deterministic question & option shuffler
  const randomizeQuestionsForStudent = useCallback((rawQuestions: Question[], studentUid: string): Question[] => {
    let hash = 0;
    for (let i = 0; i < studentUid.length; i++) {
      hash = (hash << 5) - hash + studentUid.charCodeAt(i);
      hash |= 0;
    }
    const seed = Math.abs(hash) || 12345;

    const pseudoRandom = (index: number) => {
      const x = Math.sin(seed + index) * 10000;
      return x - Math.floor(x);
    };

    const shuffledQuestions = [...rawQuestions].sort((a, b) => {
      const hashA = pseudoRandom(a.id.length);
      const hashB = pseudoRandom(b.id.length);
      return hashA - hashB;
    });

    return shuffledQuestions.map((q, qIndex) => {
      if (q.questionType !== "mcq" && q.questionType !== "multiple_correct") return q;
      if (!q.options || q.options.length === 0) return q;

      const shuffledOptions = [...q.options].sort((a, b) => {
        const hA = pseudoRandom(qIndex * 10 + a.id.length);
        const hB = pseudoRandom(qIndex * 10 + b.id.length);
        return hA - hB;
      });

      return {
        ...q,
        options: shuffledOptions,
      };
    });
  }, []);

  // Fetch Exam Data & Restore Draft (Firestore only — no seed data)
  useEffect(() => {
    async function loadExamData() {
      try {
        setIsLoading(true);

        // Load exam document by ID
        const loadedExam = await getDocument<Exam>(COLLECTIONS.EXAMS, examId);
        if (!loadedExam) {
          router.push("/student/test");
          return;
        }

        setExam(loadedExam);
        setRemainingSeconds(examDurationMinutes(loadedExam) * 60);

        // Has this student used all attempts? (scoped query: own reports for this exam)
        if (user?.uid) {
          const ownReports = await queryDocuments<{ id: string; attemptNumber?: number }>(COLLECTIONS.REPORTS, [
            where("studentId", "==", user.uid),
            where("examId", "==", examId),
          ]).catch(() => []);
          const latest = [...ownReports].sort((a, b) => (b.attemptNumber || 1) - (a.attemptNumber || 1))[0];
          if (latest) setExistingAttemptId(latest.id);
          const maxRaw = (loadedExam as unknown as { maxAttempts?: number | string }).maxAttempts;
          const maxAttempts = maxRaw === "unlimited" ? Infinity : Number(maxRaw) || 1;
          if (ownReports.length >= maxAttempts) setIsAlreadyAttempted(true);
        }
      } catch (err) {
        console.error("Failed to load exam:", err);
        router.push("/student/test");
      } finally {
        setIsLoading(false);
      }
    }

    if (examId) loadExamData();
  }, [examId, router, user]);

  /** Answers in the shape the server scores: questionId -> option id / text / list. */
  const buildProgress = useCallback((): ExamProgress => {
    const answers: ExamProgress["answers"] = {};
    Object.values(answerMap).forEach((a) => {
      const v = a.selectedAnswer;
      if (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && String(v).trim() !== "") {
        answers[a.questionId] = v as string | string[];
      }
    });
    const timeSpentPerQuestion: Record<string, number> = {};
    Object.values(telemetryMap).forEach((t) => {
      if (t.timeSpentMs > 0) timeSpentPerQuestion[t.questionId] = Math.round(t.timeSpentMs / 1000);
    });
    return {
      answers,
      markedForReview: Object.keys(paletteStates).filter((k) => paletteStates[k] === "marked_review" || paletteStates[k] === "answered_marked"),
      revisitedQuestions: [],
      timeSpentPerQuestion,
      currentQuestionIndex: currentIndex,
    };
  }, [answerMap, telemetryMap, paletteStates, currentIndex]);

  /** Starts (or resumes) the attempt on the server; the timer starts on the server too. */
  const handleStartExam = useCallback(async () => {
    if (isStarting) return;
    setIsStarting(true);
    setStartError(null);
    try {
      const session = await startExamSession(examId);
      const serverQuestions = session.questions as unknown as Question[];
      const randomized = randomizeQuestionsForStudent(serverQuestions, user?.uid || session.attemptId);

      // A local crash-recovery copy may hold answers that never reached the server.
      let localAnswers: Record<string, string | string[]> = {};
      try {
        const raw = localStorage.getItem(`exam_progress_${session.attemptId}`);
        if (raw) localAnswers = JSON.parse(raw).answers || {};
      } catch {}
      const merged = { ...session.answers, ...localAnswers } as Record<string, string | string[]>;

      const restored: Record<string, AnswerRecord> = {};
      Object.entries(merged).forEach(([qId, v]) => {
        restored[qId] = { questionId: qId, selectedAnswer: v, isCorrect: false, marksAwarded: 0, timeSpentMs: 0, paletteState: "answered" } as AnswerRecord;
      });
      const palette: Record<string, QuestionPaletteState> = {};
      randomized.forEach((q, i) => {
        const marked = session.markedForReview.includes(q.id);
        palette[q.id] = restored[q.id] ? (marked ? "answered_marked" : "answered") : marked ? "marked_review" : i === 0 ? "not_answered" : "not_visited";
      });

      setQuestions(randomized);
      setAnswerMap(restored);
      setPaletteStates(palette);
      setAttemptId(session.attemptId);
      setDeadlineAt(session.deadlineAt);
      setClockOffsetMs(session.clockOffsetMs);
      setRemainingSeconds(remainingSecondsFor(session));
      setSaveStatus(session.resumed ? "saved" : "idle");
      setHasStartedExam(true);
      questionStartTimeRef.current = Date.now();
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
      }
    } catch (err) {
      if (err instanceof ExamSessionError && err.code === "resource-exhausted") {
        setIsAlreadyAttempted(true);
      } else {
        setStartError(err instanceof Error ? err.message : "Could not start the exam.");
      }
    } finally {
      setIsStarting(false);
    }
  }, [examId, isStarting, randomizeQuestionsForStudent, user?.uid]);

  // On-device crash-recovery copy, keyed by the server attempt.
  useEffect(() => {
    if (!attemptId || !hasStartedExam) return;
    try {
      localStorage.setItem(`exam_progress_${attemptId}`, JSON.stringify({ answers: buildProgress().answers, savedAt: Date.now() }));
    } catch {}
  }, [answerMap, attemptId, hasStartedExam, buildProgress]);

  // Server autosave every 5 seconds (rules allow it only before the deadline).
  const progressRef = useRef(buildProgress);
  progressRef.current = buildProgress;
  // Only writes when something changed (plus a 30 s heartbeat): 10k students idling on a
  // question would otherwise cost ~2,000 writes a second for nothing.
  const lastSavedJsonRef = useRef("");
  const lastSavedAtRef = useRef(0);
  useEffect(() => {
    if (!hasStartedExam || isSubmitting || !attemptId) return;
    const autoSaveInterval = setInterval(async () => {
      const progress = progressRef.current();
      const json = JSON.stringify({ a: progress.answers, m: progress.markedForReview, r: progress.revisitedQuestions });
      if (json === lastSavedJsonRef.current && Date.now() - lastSavedAtRef.current < 30000) return;
      try {
        await autosaveExamSession(attemptId, progress);
        lastSavedJsonRef.current = json;
        lastSavedAtRef.current = Date.now();
        setSaveStatus("saved");
      } catch (err) {
        console.warn("[ExamPortal] Autosave failed; answers kept on this device", err);
        setSaveStatus("offline");
      }
    }, 5000);
    return () => clearInterval(autoSaveInterval);
  }, [hasStartedExam, isSubmitting, attemptId]);

  const submittingRef = useRef(false);
  const handleFinalSubmit = useCallback(async (isCheatingFlag: boolean = false, autoSubmit: boolean = false) => {
    if (submittingRef.current || !attemptId) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitExamSession(attemptId, progressRef.current(), isCheatingFlag
        ? { disqualified: true, disqualificationReason: "Tab switching violation limit exceeded (2 violations)" }
        : {}, autoSubmit);
      try { localStorage.removeItem(`exam_progress_${attemptId}`); } catch {}
      setShowSubmitModal(false);
      router.push(`/student/results?id=${result.reportId}`);
    } catch (err) {
      console.error("Submit exam error:", err);
      submittingRef.current = false;
      setSubmitError(
        `${err instanceof Error ? err.message : "We could not reach the server."} Your answers are saved on this device. Submit again to retry.`
      );
      setShowSubmitModal(true);
    } finally {
      setIsSubmitting(false);
    }
  }, [attemptId, router]);

  // Timer: recomputed from the server deadline, so it cannot drift or reset on reload.
  const autoSubmittedRef = useRef(false);
  useEffect(() => {
    if (!hasStartedExam || !deadlineAt) return;
    const tick = () => {
      const left = remainingSecondsFor({ deadlineAt, clockOffsetMs });
      setRemainingSeconds(left);
      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleFinalSubmit(false, true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [hasStartedExam, deadlineAt, clockOffsetMs, handleFinalSubmit]);

  // Anti-Cheating Engine Detector (1 Warning Limit, 2nd Violation Terminates & Flags Cheating)
  // Exempts superadmins (testing exams), identified by role only
  useEffect(() => {
    if (!hasStartedExam || isSubmitting) return;

    const isSuperadminTester = user?.role === "superadmin";

    const handleVisibilityOrBlur = () => {
      if (document.hidden || !document.hasFocus()) {
        if (isSuperadminTester) {
          return;
        }

        setTabViolations((prev) => {
          const next = prev + 1;
          if (next >= 2) {
            handleFinalSubmit(true);
          } else {
            setShowTabWarningModal(true);
          }
          return next;
        });
      }
    };

    window.addEventListener("blur", handleVisibilityOrBlur);
    document.addEventListener("visibilitychange", handleVisibilityOrBlur);

    return () => {
      window.removeEventListener("blur", handleVisibilityOrBlur);
      document.removeEventListener("visibilitychange", handleVisibilityOrBlur);
    };
  }, [hasStartedExam, isSubmitting, user, handleFinalSubmit]);

  const recordTelemetry = useCallback(
    (questionId: string) => {
      const now = Date.now();
      const elapsed = questionStartTimeRef.current > 0 ? Math.round((now - questionStartTimeRef.current) / 1000) : 0;
      questionStartTimeRef.current = now;

      setTelemetryMap((prev) => {
        const current: QuestionTelemetry = prev[questionId] || {
          attemptId: examId,
          questionId,
          timeSpentMs: 0,
          visitCount: 0,
          answerChanges: 0,
          skipCount: 0,
          finalAnswer: null,
          openTimestamps: [],
          closeTimestamps: [],
          avgThinkingTimeMs: 0,
          longestPauseMs: 0,
          isFastGuess: false,
          isCorrect: false,
          idleTimeMs: 0,
          mouseClicks: 0,
          navigationPattern: "",
        };

        return {
          ...prev,
          [questionId]: {
            ...current,
            timeSpentMs: current.timeSpentMs + elapsed * 1000,
            visitCount: current.visitCount + 1,
          },
        };
      });
    },
    [examId]
  );

  const currentQuestion = questions[currentIndex];

  const calculateCorrectness = (q: Question, selected: string | string[]): boolean => {
    if (q.questionType === "integer") {
      return String(q.correctAnswer).trim() === String(selected).trim();
    }

    if (Array.isArray(q.correctAnswer)) {
      const selArray = Array.isArray(selected) ? selected : [selected];
      if (selArray.length !== q.correctAnswer.length) return false;
      return selArray.every((s) => q.correctAnswer.includes(s));
    }

    return String(q.correctAnswer) === String(selected);
  };

  const handleOptionSelect = (optionId: string) => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    const existing = answerMap[qId];

    let newSelected: string | string[];
    if (currentQuestion.questionType === "multiple_correct") {
      const current = Array.isArray(existing?.selectedAnswer) ? existing.selectedAnswer : [];
      newSelected = current.includes(optionId)
        ? current.filter((o) => o !== optionId)
        : [...current, optionId];
    } else {
      newSelected = optionId;
    }

    const isCorrect = calculateCorrectness(currentQuestion, newSelected);
    const marks = isCorrect ? currentQuestion.marks : (currentQuestion.negativeMarks ? -currentQuestion.negativeMarks : 0);

    const record: AnswerRecord = {
      questionId: qId,
      selectedAnswer: newSelected,
      isCorrect,
      marksAwarded: marks,
      timeSpentMs: (existing?.timeSpentMs || 0) + 1000,
      paletteState: "answered",
    };

    setAnswerMap((prev) => ({
      ...prev,
      [qId]: record,
    }));

    setPaletteStates((prev) => ({
      ...prev,
      [qId]: "answered",
    }));

    setTelemetryMap((prev) => {
      const curr = prev[qId] || {
        attemptId: examId,
        questionId: qId,
        timeSpentMs: 0,
        visitCount: 1,
        answerChanges: 0,
        skipCount: 0,
        finalAnswer: null,
        openTimestamps: [],
        closeTimestamps: [],
        avgThinkingTimeMs: 0,
        longestPauseMs: 0,
        isFastGuess: false,
        isCorrect: false,
        idleTimeMs: 0,
        mouseClicks: 0,
        navigationPattern: "",
      };
      return {
        ...prev,
        [qId]: {
          ...curr,
          answerChanges: curr.answerChanges + 1,
          finalAnswer: newSelected,
          isCorrect,
        },
      };
    });
  };

  const handleNumericalChange = (val: string) => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    const isCorrect = String(currentQuestion.correctAnswer).trim() === val.trim();
    const marks = isCorrect ? currentQuestion.marks : 0;

    const record: AnswerRecord = {
      questionId: qId,
      selectedAnswer: val,
      isCorrect,
      marksAwarded: marks,
      timeSpentMs: (answerMap[qId]?.timeSpentMs || 0) + 1000,
      paletteState: val.trim() !== "" ? "answered" : "not_answered",
    };

    setAnswerMap((prev) => ({
      ...prev,
      [qId]: record,
    }));

    setPaletteStates((prev) => ({
      ...prev,
      [qId]: val.trim() !== "" ? "answered" : "not_answered",
    }));
  };

  const handleSaveAndNext = () => {
    if (!currentQuestion) return;
    recordTelemetry(currentQuestion.id);
    if (currentIndex < questions.length - 1) {
      const nextQ = questions[currentIndex + 1];
      setCurrentIndex(currentIndex + 1);
      setPaletteStates((prev) => ({
        ...prev,
        [nextQ.id]: prev[nextQ.id] === "answered" || prev[nextQ.id] === "marked_review" || prev[nextQ.id] === "answered_marked"
          ? prev[nextQ.id]
          : "not_answered",
      }));
    } else {
      // Last question: the natural next step is to review and submit.
      setShowSubmitModal(true);
    }
  };

  const handleMarkForReviewAndNext = () => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    const isAns = !!answerMap[qId];

    const targetState: QuestionPaletteState = isAns ? "answered_marked" : "marked_review";

    setPaletteStates((prev) => ({
      ...prev,
      [qId]: targetState,
    }));
    recordTelemetry(qId);

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    setAnswerMap((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
    setPaletteStates((prev) => ({
      ...prev,
      [qId]: "not_answered",
    }));
  };

  const handleNavigateQuestion = (idx: number) => {
    if (currentQuestion) recordTelemetry(currentQuestion.id);
    setCurrentIndex(idx);
    const targetQ = questions[idx];
    setPaletteStates((prev) => ({
      ...prev,
      [targetQ.id]: prev[targetQ.id] === "not_visited" ? "not_answered" : prev[targetQ.id],
    }));
  };

  const formatTimer = (totalSecs: number) => {
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  if (isLoading) {
    return (
      <div className="h-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-4 font-mono">
        <Clock className="h-10 w-10 text-indigo-500 animate-spin" />
        <p className="text-sm font-bold tracking-wider">LOADING EXAMINATION PLATFORM...</p>
      </div>
    );
  }

  const answeredCount = Object.values(paletteStates).filter((s) => s === "answered" || s === "answered_marked").length;
  const notAnsweredCount = Object.values(paletteStates).filter((s) => s === "not_answered").length;
  const markedReviewCount = Object.values(paletteStates).filter((s) => s === "marked_review").length;

  const currentQuestionText = currentQuestion?.questionText || (currentQuestion as unknown as Record<string, string>)?.text || "Question content loading...";
  const currentSelectedAnswer = answerMap[currentQuestion?.id || ""]?.selectedAnswer;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-100 text-slate-900 overflow-hidden font-sans select-none w-screen h-screen">
      {/* Header */}
      <header className="h-14 bg-slate-900 border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between shrink-0 shadow-md text-white">
        <div className="flex items-center gap-3">
          <ZeePrepLogo size="sm" variant="dark" />
          <Badge className="hidden sm:inline-flex bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px]">
            LIVE SECURE EXAM
          </Badge>
          {isOffline ? (
            <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-[10px] animate-pulse">
              OFFLINE MODE (Saved in IndexedDB)
            </Badge>
          ) : (
            <Badge className="hidden md:inline-flex bg-indigo-500/20 text-indigo-300 border-indigo-500/40 text-[10px]">
              IndexedDB Auto-Sync Active
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-800/80 border border-slate-700 px-2.5 sm:px-4 py-1.5 rounded-xl font-mono">
            <Clock className="h-4 w-4 text-indigo-400 animate-pulse" />
            <span className="text-[10px] sm:text-xs font-bold text-slate-400 hidden sm:inline">TIME REMAINING:</span>
            <span className={cn("font-black text-xs sm:text-sm", remainingSeconds < 300 ? "text-red-400 animate-bounce" : "text-emerald-400")}>
              {formatTimer(remainingSeconds)}
            </span>
          </div>

          <Button
            onClick={toggleFullscreen}
            variant="outline"
            className="h-9 px-3 border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white font-bold text-xs rounded-xl gap-1.5"
          >
            {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{isFullscreen ? "Exit Fullscreen" : "Fullscreen Lock"}</span>
          </Button>

          <Button
            onClick={() => setShowSubmitModal(true)}
            className="h-9 px-3 sm:px-5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs rounded-xl shadow-md gap-1.5"
          >
            <Send className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Submit Exam</span><span className="sm:hidden">Submit</span>
          </Button>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Question Canvas Area */}
        <main className="flex-1 bg-white flex flex-col justify-between overflow-y-auto border-r border-slate-200">
          <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto w-full space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <span className="h-7 w-7 rounded-lg bg-indigo-50 border border-indigo-200 font-mono font-bold text-indigo-700 text-xs flex items-center justify-center">
                  Q{currentIndex + 1}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Question Type: <strong className="text-slate-700">{(currentQuestion?.questionType || "MCQ").toUpperCase()}</strong>
                </span>
              </div>

              {/* Crisp Color-Coded Marks Badges */}
              <div className="flex items-center gap-2 text-xs font-mono font-bold">
                <span className="text-emerald-800 bg-emerald-100 px-3 py-1 rounded-lg border border-emerald-300 shadow-2xs">
                  +{currentQuestion?.marks || 4} Marks
                </span>
                {currentQuestion?.negativeMarks ? (
                  <span className="text-red-800 bg-red-100 px-3 py-1 rounded-lg border border-red-300 shadow-2xs">
                    -{currentQuestion.negativeMarks} Mark
                  </span>
                ) : null}
              </div>
            </div>

            <div className="text-base sm:text-lg font-extrabold text-slate-900 leading-relaxed font-display">
              {currentQuestionText}
            </div>

            <div className="space-y-3 pt-2">
              {currentQuestion?.questionType === "integer" ? (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Enter Numerical Answer:</label>
                  <input
                    type="number"
                    step="any"
                    value={typeof currentSelectedAnswer === "string" ? currentSelectedAnswer : ""}
                    onChange={(e) => handleNumericalChange(e.target.value)}
                    aria-label="Type value..." placeholder="Type value..."
                    className="w-full sm:w-64 h-12 px-4 rounded-xl bg-canvas border border-slate-300 font-mono font-bold text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              ) : (
                currentQuestion?.options?.map((opt, oIdx) => {
                  const letter = String.fromCharCode(65 + oIdx);
                  const isSelected = Array.isArray(currentSelectedAnswer)
                    ? currentSelectedAnswer.includes(opt.id)
                    : currentSelectedAnswer === opt.id;

                  return (
                    <button
                      key={opt.id}
                      onClick={() => handleOptionSelect(opt.id)}
                      className={cn(
                        "w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-4 text-xs font-bold leading-relaxed",
                        isSelected
                          ? "bg-indigo-50/80 border-indigo-600 text-indigo-950 ring-2 ring-indigo-600/30 shadow-xs"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-canvas hover:border-slate-300"
                      )}
                    >
                      <span
                        className={cn(
                          "h-8 w-8 rounded-xl font-mono font-black text-xs flex items-center justify-center shrink-0 transition-colors",
                          isSelected
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "bg-slate-100 text-slate-600"
                        )}
                      >
                        {letter}
                      </span>
                      <span className="flex-1">{opt.text}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="min-h-16 bg-canvas border-t border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 font-sans">
            <div className="flex items-center gap-2">
              <Button
                onClick={handleMarkForReviewAndNext}
                variant="outline"
                className="h-10 px-3 sm:px-4 rounded-xl border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold text-xs gap-1.5"
              >
                <BookmarkPlus className="h-4 w-4" /> <span className="hidden sm:inline">Mark for Review & Next</span><span className="sm:hidden">Review</span>
              </Button>
              <Button
                onClick={handleClearResponse}
                variant="ghost"
                className="h-10 px-3 text-slate-500 hover:text-slate-900 font-bold text-xs gap-1"
              >
                <RotateCcw className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Clear Response</span><span className="sm:hidden">Clear</span>
              </Button>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <Button
                onClick={() => handleNavigateQuestion(Math.max(0, currentIndex - 1))}
                disabled={currentIndex === 0}
                variant="outline"
                className="h-10 px-3 sm:px-4 rounded-xl border-slate-300 font-bold text-xs gap-1"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <Button
                onClick={handleSaveAndNext}
                className="h-10 px-5 sm:px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md gap-1"
              >
                {currentIndex === questions.length - 1 ? "Save & Finish" : "Save & Next"} <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </main>

        {/* Responsive Candidate Summary & Question Palette Sidebar with Unclipped Fit */}
        <aside className="w-full lg:w-84 xl:w-92 bg-canvas flex flex-col justify-between p-4 sm:p-5 border-t lg:border-t-0 lg:border-l border-slate-200 overflow-y-auto shrink-0 font-sans">
          <div className="space-y-6">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 shadow-2xs">
              <h3 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider font-display">Candidate Summary</h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono font-bold">
                <div className="bg-emerald-50 text-emerald-900 p-2.5 rounded-xl border border-emerald-200">
                  <span className="block text-[10px] text-emerald-700 uppercase font-sans font-bold">Answered</span>
                  <span className="text-base font-black text-emerald-800">{answeredCount}</span>
                </div>
                <div className="bg-red-50 text-red-900 p-2.5 rounded-xl border border-red-200">
                  <span className="block text-[10px] text-red-700 uppercase font-sans font-bold">Unanswered</span>
                  <span className="text-base font-black text-red-800">{notAnsweredCount}</span>
                </div>
                <div className="bg-purple-50 text-purple-900 p-2.5 rounded-xl border border-purple-200 col-span-2">
                  <span className="block text-[10px] text-purple-700 uppercase font-sans font-bold">Marked for Review</span>
                  <span className="text-base font-black text-purple-800">{markedReviewCount}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-extrabold text-xs text-slate-700 uppercase tracking-wider">Question Palette</h4>
              <div className="bg-white p-2 sm:p-3 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-2 max-h-64 lg:max-h-96 overflow-y-auto p-1.5 pr-3.5 font-mono text-xs">
                  {questions.map((q, idx) => {
                    const state = paletteStates[q.id] || "not_visited";
                    const isCurrent = idx === currentIndex;

                    let stateStyles = "bg-slate-200 text-slate-700 border-slate-300";
                    if (state === "answered") stateStyles = "bg-emerald-600 text-white border-emerald-700 shadow-xs";
                    else if (state === "not_answered") stateStyles = "bg-red-600 text-white border-red-700 shadow-xs hover:bg-red-700";
                    else if (state === "marked_review") stateStyles = "bg-purple-600 text-white border-purple-700 shadow-xs";
                    else if (state === "answered_marked") stateStyles = "bg-purple-800 text-white border-purple-900 ring-2 ring-purple-300";

                    return (
                      <button
                        key={q.id}
                        onClick={() => handleNavigateQuestion(idx)}
                        className={cn(
                          "h-10 w-full rounded-xl font-mono font-bold text-xs border transition-all flex items-center justify-center shrink-0",
                          stateStyles,
                          isCurrent && "ring-4 ring-indigo-400 scale-105 z-10 font-black shadow-md"
                        )}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Enhanced Pre-Exam Rules Modal */}
      <Dialog open={!hasStartedExam}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black font-display text-slate-900">
              {exam?.title || "Examination"}
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-xs mt-1">
              Please read the exam rules and instructions carefully before starting the timer.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="grid grid-cols-3 gap-2 bg-canvas p-3 rounded-2xl border border-slate-200 text-center font-mono text-xs">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Duration</p>
                <p className="font-extrabold text-indigo-600 text-sm mt-0.5">{examDurationMinutes(exam)} Mins</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Questions</p>
                <p className="font-extrabold text-slate-900 text-sm mt-0.5">{exam?.questionIds?.length ?? "—"}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Total Marks</p>
                <p className="font-extrabold text-slate-900 text-sm mt-0.5">{exam?.totalMarks || "—"}</p>
              </div>
            </div>

            <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 text-xs text-amber-950 space-y-2.5 font-medium">
              <p className="font-extrabold text-amber-950 uppercase tracking-wider text-[11px]">EXAMINATION RULES & MARKING SCHEME:</p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[11px]">
                <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 font-extrabold px-2.5 py-1 rounded-lg">
                  Marks per question as set by your teacher
                </span>
                <span className={cn(
                  "font-extrabold px-2.5 py-1 rounded-lg border",
                  (exam as unknown as { negativeMarkingEnabled?: boolean })?.negativeMarkingEnabled
                    ? "bg-red-100 text-red-800 border-red-300"
                    : "bg-slate-100 text-slate-700 border-slate-300"
                )}>
                  {(exam as unknown as { negativeMarkingEnabled?: boolean })?.negativeMarkingEnabled ? "Negative marking ON" : "No negative marking"}
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-emerald-600 shrink-0" />
                  <span><strong>Green</strong> = Attempted & Answered</span>
                </p>
                <p className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-red-600 shrink-0" />
                  <span><strong>True Red</strong> = Visited & Left Unanswered</span>
                </p>
                <p className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-purple-600 shrink-0" />
                  <span><strong>Purple</strong> = Marked for Review</span>
                </p>
                <p className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-slate-300 border border-slate-400 shrink-0" />
                  <span><strong>Grey</strong> = Not Visited Yet</span>
                </p>
              </div>

              <p className="text-[11px] text-amber-800 pt-1">
                • Answers are saved to the server every few seconds. The timer runs on the server and keeps running if you close this page.
              </p>
            </div>
            {startError && (
              <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                {startError}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              onClick={handleStartExam}
              disabled={isStarting || isAlreadyAttempted}
              className="w-full h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-sm shadow-lg shadow-indigo-200"
            >
              {isStarting ? "Starting…" : "I Agree & Start Examination Now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Anti-Cheating Violation Alert Dialog (1 Warning Limit, 2nd Violation Terminates & Flags Cheating) */}
      <Dialog open={showTabWarningModal} onOpenChange={setShowTabWarningModal}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-black font-display text-red-600 flex items-center gap-2">
              <AlertCircle className="h-6 w-6 text-red-600 animate-pulse" />
              Anti-Cheating Warning (1 of 1)
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-xs mt-1">
              Tab switching or focus loss was detected during your live examination.
            </DialogDescription>
          </DialogHeader>

          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 my-2 text-xs space-y-2 text-red-950 font-medium">
            <div className="flex items-center justify-between font-mono font-extrabold text-sm text-red-700">
              <span>Warning Status:</span>
              <span className="bg-red-600 text-white px-3 py-1 rounded-xl text-xs">{tabViolations} / 1 Warning Used</span>
            </div>
            <p className="text-[11px] leading-relaxed text-red-900">
              Leaving the examination window or switching tabs is strictly prohibited. <strong>If you switch tabs again, your examination will IMMEDIATELY TERMINATE and your report will be permanently flagged for CHEATING!</strong>
            </p>
          </div>

          <DialogFooter>
            <Button
              onClick={() => setShowTabWarningModal(false)}
              className="w-full rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs h-10 shadow-md"
            >
              I Understand — Resume Exam
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Submit Modal */}
      <Dialog open={showSubmitModal} onOpenChange={setShowSubmitModal}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-black font-display text-slate-900">
              Submit Examination?
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-xs mt-1">
              Are you sure you want to finish and submit your exam attempt?
            </DialogDescription>
          </DialogHeader>

          <div className="bg-canvas p-4 rounded-2xl border border-slate-200 my-2 font-mono text-xs space-y-2">
            <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
              <span className="text-slate-500 font-bold">Total Questions:</span>
              <span className="font-extrabold text-slate-900">{questions.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Answered:</span>
              <span className="font-bold text-emerald-600">{answeredCount} Questions</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Unanswered:</span>
              <span className="font-bold text-rose-600">{notAnsweredCount} Questions</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Marked for Review:</span>
              <span className="font-bold text-purple-600">{markedReviewCount} Questions</span>
            </div>
            <div className="flex justify-between border-t border-slate-200/60 pt-1.5 text-indigo-700 font-extrabold">
              <span>Time Remaining:</span>
              <span>{Math.floor(remainingSeconds / 60)}m {remainingSeconds % 60}s</span>
            </div>
          </div>

          {submitError && (
            <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
              {submitError}
            </p>
          )}

          <DialogFooter className="flex gap-2">
            <Button
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setShowSubmitModal(false)}
              className="flex-1 rounded-2xl text-xs font-bold"
            >
              Return to Exam
            </Button>
            <Button
              onClick={() => handleFinalSubmit(false)}
              disabled={isSubmitting}
              className="flex-1 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-md gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Submitting...
                </>
              ) : (
                "Yes, Submit Final Exam"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Already Attempted Lock Modal */}
      <Dialog open={isAlreadyAttempted}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-md text-center space-y-4">
          <div className="h-16 w-16 rounded-3xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto shadow-xs">
            <AlertCircle className="h-8 w-8" />
          </div>
          <div className="space-y-1">
            <DialogTitle className="text-xl font-black font-display text-slate-900">
              Examination Already Submitted
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-xs leading-relaxed">
              You have already completed your attempt for this examination. Students are permitted only 1 attempt per exam.
            </DialogDescription>
          </div>
          <DialogFooter>
            <Button
              onClick={() => router.push(`/student/results?id=${existingAttemptId}`)}
              className="w-full h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-md"
            >
              View My Performance Scorecard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
