import React, { useEffect, useState, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
  SafeAreaView,
  Image,
  Platform,
  useWindowDimensions,
  BackHandler,
  AppState,
  AppStateStatus,
  TextInput,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useKeepAwake } from "expo-keep-awake";
import { useAuthStore } from "../../stores/auth-store";
import { useExamStore } from "../../stores/exam-store";
import { showZeeAlert } from "../../stores/alert-store";
import { normalizeQuestionOption } from "../../utils/question-normalizer";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import {
  startExamSession,
  autosaveExamSession,
  submitExamSession,
  saveLocalProgress,
  loadLocalProgress,
  clearLocalProgress,
  remainingSecondsFor,
  ExamSessionError,
  type ExamProgress,
} from "../../services/exam-session";
import { AnimatedPressable } from "../../components/AnimatedPressable";
import type { Exam, Question } from "../../types";

type SaveStatus = "idle" | "saving" | "saved" | "offline";
const SERVER_AUTOSAVE_DEBOUNCE_MS = 2500;
const SERVER_AUTOSAVE_HEARTBEAT_MS = 30000;
const PALETTE_STATUS_LABEL: Record<string, string> = {
  answered: "answered",
  not_answered: "not answered",
  marked_review: "marked for review",
  answered_marked: "answered and marked for review",
  not_visited: "not visited",
};
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  FileCheck,
  Send,
  RotateCcw,
  Check,
  Maximize,
  Minimize,
  Grid,
  X,
} from "lucide-react-native";
import { C } from "../../constants/tokens";

export function getQuestionText(q?: Question | any): string {
  if (!q) return "Untitled Question";
  const text = q.text || q.questionText || q.question || q.statement || q.title;
  if (text && String(text).trim().length > 0) {
    return String(text).trim();
  }
  return "Untitled Question";
}

export default function ExamEngineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && width >= 860;
  // A sleeping screen counts as leaving the app, which would trip the anti-cheat strike.
  useKeepAwake();

  const {
    currentExam,
    questions,
    currentQuestionIndex,
    answers,
    markedForReview,
    remainingSeconds,
    isExamActive,
    isSubmitting,
    startSession,
    selectAnswer,
    clearAnswer,
    toggleMarkForReview,
    goToQuestion,
    tickTimer,
    resetExamEngine,
  } = useExamStore();

  const [loading, setLoading] = useState(true);
  const [visitedMap, setVisitedMap] = useState<Record<string, boolean>>({});
  const [answeredMarkedList, setAnsweredMarkedList] = useState<string[]>([]);
  const [selectedTempAnswer, setSelectedTempAnswer] = useState<string | number | undefined>(undefined);
  const [showSubmitConfirmModal, setShowSubmitConfirmModal] = useState(false);
  const [submittingModalVisible, setSubmittingModalVisible] = useState(false);
  const [submittingProgress, setSubmittingProgress] = useState(0);
  const [submittingStepText, setSubmittingStepText] = useState("Submitting your answers...");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const submittingRef = useRef(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastServerSaveRef = useRef(0);
  const submitRef = useRef<(auto?: boolean) => void>(() => {});
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobilePaletteVisible, setMobilePaletteVisible] = useState(false);

  const currentProgress = (): ExamProgress => {
    const st = useExamStore.getState();
    return {
      answers: st.answers,
      markedForReview: st.markedForReview,
      revisitedQuestions: st.revisitedQuestions,
      timeSpentPerQuestion: st.timeSpentPerQuestion,
      currentQuestionIndex: st.currentQuestionIndex,
    };
  };

  /** Writes progress to the server (rules-guarded autosave). Never throws. */
  const flushServerAutosave = async () => {
    const attemptId = useExamStore.getState().attemptId;
    if (!attemptId || submittingRef.current) return;
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    setSaveStatus("saving");
    lastServerSaveRef.current = Date.now();
    try {
      await autosaveExamSession(attemptId, currentProgress());
      setSaveStatus("saved");
    } catch (err) {
      console.warn("[exam] autosave failed; progress kept on device", err);
      setSaveStatus("offline");
    }
  };

  /** Saves on-device immediately and schedules a debounced server autosave. */
  const scheduleSave = () => {
    const attemptId = useExamStore.getState().attemptId;
    if (!attemptId) return;
    saveLocalProgress(attemptId, currentProgress());
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(flushServerAutosave, SERVER_AUTOSAVE_DEBOUNCE_MS);
  };

  // Initialize Exam: the server creates or resumes the attempt and returns the question set.
  useEffect(() => {
    let cancelled = false;
    async function initExam() {
      if (!id || !user) return;
      setLoading(true);

      try {
        const examSnap = await getDoc(doc(db, "exams", String(id)));
        if (!examSnap.exists()) {
          throw new ExamSessionError("This exam could not be found.", "not-found");
        }
        const exam = { id: examSnap.id, ...examSnap.data() } as Exam;
        const session = await startExamSession(exam.id);
        if (cancelled) return;
        if (!session.questions || session.questions.length === 0) {
          throw new ExamSessionError("This exam has no questions yet.", "failed-precondition");
        }

        // A local copy may hold answers that never reached the server (app killed offline).
        const local = await loadLocalProgress(session.attemptId);
        const merged = local
          ? {
              ...session,
              answers: { ...session.answers, ...local.answers },
              markedForReview: Array.from(new Set([...(session.markedForReview || []), ...(local.markedForReview || [])])),
              timeSpentPerQuestion: { ...session.timeSpentPerQuestion, ...local.timeSpentPerQuestion },
            }
          : session;

        startSession(exam, merged);
        const visited: Record<string, boolean> = {};
        merged.questions.forEach((q, i) => {
          if (i === 0 || merged.answers[q.id] !== undefined) visited[q.id] = true;
        });
        setVisitedMap(visited);
        setSaveStatus(session.resumed ? "saved" : "idle");
        setLoading(false);

        if (remainingSecondsFor(session) <= 0) {
          // Time ran out while the app was closed: submit what was saved.
          setTimeout(() => submitRef.current(true), 0);
        }
      } catch (err: any) {
        if (cancelled) return;
        setLoading(false);
        const message = err instanceof ExamSessionError ? err.message : "Could not load the requested examination paper.";
        showZeeAlert("Exam unavailable", message, [{ text: "Back", onPress: () => router.replace("/(tabs)/exams" as any) }], "error");
      }
    }

    initExam();

    return () => {
      cancelled = true;
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      resetExamEngine();
    };
  }, [id, user?.uid]);

  // Sync temp answer with active question
  useEffect(() => {
    if (questions[currentQuestionIndex]) {
      const qId = questions[currentQuestionIndex].id;
      setSelectedTempAnswer(answers[qId]);
      setVisitedMap((prev) => ({ ...prev, [qId]: true }));
    }
  }, [currentQuestionIndex, questions, answers]);

  // Persist whenever answers or review marks change.
  useEffect(() => {
    if (isExamActive) scheduleSave();
  }, [answers, markedForReview]);

  // Timer: remaining time is recomputed from the server deadline every tick.
  useEffect(() => {
    if (!isExamActive) return;

    const interval = setInterval(() => {
      tickTimer();
      const state = useExamStore.getState();
      if (state.remainingSeconds <= 0) {
        clearInterval(interval);
        submitRef.current(true);
        return;
      }
      if (Date.now() - lastServerSaveRef.current > SERVER_AUTOSAVE_HEARTBEAT_MS) {
        flushServerAutosave();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isExamActive]);

  const toggleFullscreen = () => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
        }
      }
    }
  };

  const handleAutoSubmit = () => {
    submitRef.current(true);
  };

  const currentQ: Question | undefined = questions[currentQuestionIndex];

  // NTA CBT BUTTON HANDLERS
  const persistCurrentDraft = () => {
    scheduleSave();
  };

  // Answers are saved the moment they are picked, so moving with Next, Back or the palette never loses them.
  const pickAnswer = (value: string) => {
    if (!currentQ) return;
    setSelectedTempAnswer(value);
    if (value === "") clearAnswer(currentQ.id);
    else selectAnswer(currentQ.id, value);
  };

  const handleSaveAndNext = () => {
    if (!currentQ) return;
    const qId = currentQ.id;
    if (selectedTempAnswer !== undefined && selectedTempAnswer !== "") {
      selectAnswer(qId, selectedTempAnswer);
      setAnsweredMarkedList((prev) => prev.filter((id) => id !== qId));
      if (markedForReview.includes(qId)) toggleMarkForReview(qId);
    }
    persistCurrentDraft();
    if (currentQuestionIndex < questions.length - 1) {
      goToQuestion(currentQuestionIndex + 1);
    } else {
      // Last question: the natural next step is to review and submit.
      setShowSubmitConfirmModal(true);
    }
  };

  const handleClearResponse = () => {
    if (!currentQ) return;
    const qId = currentQ.id;
    clearAnswer(qId);
    setSelectedTempAnswer(undefined);
    setAnsweredMarkedList((prev) => prev.filter((id) => id !== qId));
    if (markedForReview.includes(qId)) toggleMarkForReview(qId);
    persistCurrentDraft();
  };

  const handleSaveAndMarkForReview = () => {
    if (!currentQ) return;
    const qId = currentQ.id;
    if (selectedTempAnswer !== undefined && selectedTempAnswer !== "") {
      selectAnswer(qId, selectedTempAnswer);
      if (!answeredMarkedList.includes(qId)) {
        setAnsweredMarkedList((prev) => [...prev, qId]);
      }
      if (markedForReview.includes(qId)) toggleMarkForReview(qId);
    } else {
      if (!markedForReview.includes(qId)) toggleMarkForReview(qId);
    }
    persistCurrentDraft();
    if (currentQuestionIndex < questions.length - 1) {
      goToQuestion(currentQuestionIndex + 1);
    }
  };

  const handleMarkForReviewAndNext = () => {
    if (!currentQ) return;
    const qId = currentQ.id;
    if (selectedTempAnswer !== undefined && selectedTempAnswer !== "") {
      if (!answeredMarkedList.includes(qId)) {
        setAnsweredMarkedList((prev) => [...prev, qId]);
      }
    } else {
      if (!markedForReview.includes(qId)) toggleMarkForReview(qId);
    }
    persistCurrentDraft();
    if (currentQuestionIndex < questions.length - 1) {
      goToQuestion(currentQuestionIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      goToQuestion(currentQuestionIndex - 1);
    }
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      goToQuestion(currentQuestionIndex + 1);
    }
  };

  const violationCountRef = useRef(0);
  const isDisqualifiedRef = useRef(false);

  // Hardware Back / Gesture Navigation Interceptor
  useEffect(() => {
    const onHardwareBack = () => {
      handleLeaveExam();
      return true;
    };
    const backSubscription = BackHandler.addEventListener("hardwareBackPress", onHardwareBack);
    return () => backSubscription.remove();
  }, [currentExam, user]);

  // Web beforeunload interceptor
  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const onBeforeUnload = (e: BeforeUnloadEvent) => {
        if (isExamActive && !isDisqualifiedRef.current) {
          e.preventDefault();
          e.returnValue = "Your answers are saved, but the exam timer keeps running.";
          return e.returnValue;
        }
      };
      window.addEventListener("beforeunload", onBeforeUnload);
      return () => window.removeEventListener("beforeunload", onBeforeUnload);
    }
  }, [isExamActive]);

  // Anti-Cheating Proctoring (App Switch / Minimize / Tab Switch)
  useEffect(() => {
    if (!isExamActive || isDisqualifiedRef.current) return;

    // Mobile AppState Listener
    const appStateSubscription = AppState.addEventListener("change", (nextAppState: AppStateStatus) => {
      if (isDisqualifiedRef.current) return;

      if (nextAppState === "background" || nextAppState === "inactive") {
        violationCountRef.current += 1;

        if (violationCountRef.current === 1) {
          // Strike 1 Warning
          setTimeout(() => {
            showZeeAlert(
              "⚠️ Anti-Cheating Warning (Strike 1 of 2)",
              "Switching apps, minimizing, or dragging to background is strictly prohibited during live proctored exams! If you switch or minimize again, your examination will be immediately TERMINATED and you will be marked as a CHEATER.",
              [{ text: "I Understand & Return to Exam" }],
              "warning"
            );
          }, 300);
        } else if (violationCountRef.current >= 2) {
          // Strike 2 Disqualification
          isDisqualifiedRef.current = true;
          executeDisqualification();
        }
      }
    });

    // Web Tab Switch & Window Blur Listener
    let handleWebVisibility: any;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      handleWebVisibility = () => {
        if (document.hidden && !isDisqualifiedRef.current) {
          violationCountRef.current += 1;
          if (violationCountRef.current === 1) {
            showZeeAlert(
              "⚠️ Anti-Cheating Warning (Strike 1 of 2)",
              "Tab switching or unfocusing the examination window is strictly prohibited! If you switch tabs again, your examination will be immediately TERMINATED and you will be marked as a CHEATER.",
              [{ text: "I Understand & Return to Exam" }],
              "warning"
            );
          } else if (violationCountRef.current >= 2) {
            isDisqualifiedRef.current = true;
            executeDisqualification();
          }
        }
      };
      document.addEventListener("visibilitychange", handleWebVisibility);
    }

    return () => {
      appStateSubscription.remove();
      if (Platform.OS === "web" && typeof document !== "undefined" && handleWebVisibility) {
        document.removeEventListener("visibilitychange", handleWebVisibility);
      }
    };
  }, [isExamActive, currentExam, user]);

  const executeDisqualification = async () => {
    const attemptId = useExamStore.getState().attemptId;
    submittingRef.current = true;
    useExamStore.setState({ isExamActive: false, isSubmitting: true });
    let recorded = false;
    if (attemptId) {
      try {
        await submitExamSession(attemptId, currentProgress(), {
          disqualified: true,
          disqualificationReason: "Repeated app switching / minimising during a proctored exam",
        });
        recorded = true;
        await clearLocalProgress(attemptId);
      } catch (e) {
        console.error("Disqualification could not be recorded:", e);
      }
    }
    useExamStore.setState({ isSubmitting: false });

    showZeeAlert(
      "Examination Terminated",
      recorded
        ? "Your examination was terminated because the app was switched or minimised repeatedly. This attempt is recorded with a score of 0 and your teacher can see why."
        : "Your examination was terminated because the app was switched or minimised repeatedly. We could not reach the server to record this; your saved answers will be graded when time runs out.",
      [
        {
          text: "Acknowledge & Exit",
          style: "destructive",
          onPress: () => router.replace("/(tabs)/exams" as any),
        },
      ],
      "error"
    );
  };

  const handleLeaveExam = () => {
    showZeeAlert(
      "Leave the exam?",
      "Your answers are saved and you can resume later, but the exam timer keeps running while you are away.",
      [
        { text: "Continue Exam", style: "cancel" },
        {
          text: "Leave",
          style: "destructive",
          onPress: async () => {
            await flushServerAutosave();
            useExamStore.setState({ isExamActive: false });
            router.back();
          },
        },
      ],
      "warning"
    );
  };

  const executeFinalSubmission = async (auto: boolean = false) => {
    const attemptId = useExamStore.getState().attemptId;
    if (!currentExam || !user || !attemptId || submittingRef.current) return;
    submittingRef.current = true;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    setShowSubmitConfirmModal(false);
    setSubmittingModalVisible(true);
    setSubmittingProgress(30);
    setSubmittingStepText(auto ? "Time is up. Submitting your answers..." : "Submitting your answers...");
    useExamStore.setState({ isSubmitting: true, isExamActive: false });

    const progress = currentProgress();
    await saveLocalProgress(attemptId, progress);

    try {
      const result = await submitExamSession(attemptId, progress, {}, auto);
      setSubmittingProgress(100);
      setSubmittingStepText(result.late ? "Submitted after the deadline; your last saved answers were graded." : "Submitted. Opening your report...");
      await clearLocalProgress(attemptId);
      setTimeout(() => {
        useExamStore.setState({ isSubmitting: false });
        setSubmittingModalVisible(false);
        router.replace(`/results/${result.reportId}` as any);
      }, 600);
    } catch (err: any) {
      console.error("Exam submission error:", err);
      submittingRef.current = false;
      useExamStore.setState({ isSubmitting: false });
      setSubmittingModalVisible(false);
      // Answering can only continue while the server deadline has not passed.
      const st = useExamStore.getState();
      const timeLeft = st.deadlineAt ? remainingSecondsFor({ deadlineAt: st.deadlineAt, clockOffsetMs: st.clockOffsetMs }) : 0;
      if (timeLeft > 0) useExamStore.setState({ isExamActive: true });
      showZeeAlert(
        "Submission not confirmed",
        `${err?.message || "We could not reach the server."} Your answers are saved on this device. Tap Retry to submit again.`,
        [
          { text: "Retry", onPress: () => submitRef.current(auto) },
          ...(timeLeft > 0 ? [{ text: "Back to exam", style: "cancel" as const }] : []),
        ],
        "error"
      );
    }
  };
  submitRef.current = executeFinalSubmission;

  const formatTimer = (seconds?: number | null) => {
    if (seconds === undefined || seconds === null || isNaN(seconds) || seconds < 0) {
      return "00:00";
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (loading || !currentExam) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={C.primary} />
        <Text style={styles.loadingText}>Loading Examination Paper...</Text>
      </View>
    );
  }

  // Calculate NTA Palette Counts
  let answeredCount = 0;
  let notAnsweredCount = 0;
  let markedReviewCount = 0;
  let answeredMarkedCount = 0;
  let notVisitedCount = 0;

  questions.forEach((q) => {
    const isAns = answers[q.id] !== undefined && answers[q.id] !== "";
    const isRev = markedForReview.includes(q.id);
    const isAnsMarked = answeredMarkedList.includes(q.id) && isAns;
    const isVisited = !!visitedMap[q.id];

    if (isAnsMarked) answeredMarkedCount++;
    else if (isAns) answeredCount++;
    else if (isRev) markedReviewCount++;
    else if (isVisited) notAnsweredCount++;
    else notVisitedCount++;
  });

  const getQuestionStatus = (q: Question, idx: number) => {
    const isAns = answers[q.id] !== undefined && answers[q.id] !== "";
    const isRev = markedForReview.includes(q.id);
    const isAnsMarked = answeredMarkedList.includes(q.id) && isAns;
    const isVisited = !!visitedMap[q.id];

    if (isAnsMarked) return "answered_marked";
    if (isAns) return "answered";
    if (isRev) return "marked_review";
    if (isVisited) return "not_answered";
    return "not_visited";
  };

  return (
    <View style={styles.ntaContainer}>
      {/* 1. TOP HEADER (NTA JEE / NEET CBT STYLE) */}
      <View style={[styles.ntaHeader, !isDesktopWeb && styles.ntaHeaderMobile]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity style={styles.exitBtn} onPress={handleLeaveExam} activeOpacity={0.8} accessibilityRole="button">
            <ChevronLeft size={16} color={C.white} />
            <Text style={styles.exitBtnText}>Exit Exam</Text>
          </TouchableOpacity>
          {isDesktopWeb && (
            <Text style={styles.examTitleText} numberOfLines={1}>
              {currentExam.title}
            </Text>
          )}
          <Text
            style={[
              styles.saveStatusText,
              saveStatus === "saved" && styles.saveStatusSaved,
              saveStatus === "offline" && styles.saveStatusOffline,
            ]}
            accessibilityLiveRegion="polite"
          >
            {saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ All answers saved" : saveStatus === "offline" ? "Offline · saved on device" : "Auto-save on"}
          </Text>
        </View>

        {isDesktopWeb && (
          <View style={styles.headerRight}>
            <View style={[styles.timerPill, remainingSeconds < 300 && styles.timerPillWarning]}>
              <Clock size={15} color={remainingSeconds < 300 ? C.red500 : C.green500} />
              <Text style={styles.timerLabel}>Time Left:</Text>
              <Text style={[styles.timerValue, remainingSeconds < 300 && styles.timerValueWarning]}>
                {formatTimer(remainingSeconds)}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.fullscreenBtn}
              onPress={toggleFullscreen}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={isFullscreen ? "Exit full screen" : "Enter full screen"}
            >
              {isFullscreen ? <Minimize size={15} color={C.slate600} /> : <Maximize size={15} color={C.slate600} />}
            </TouchableOpacity>
          </View>
        )}

        {!isDesktopWeb && (
          <Text style={styles.examTitleMobile} numberOfLines={2} accessibilityRole="header">
            {currentExam.title}
          </Text>
        )}
      </View>

      {/* 2. MAIN 2-PANE EXAM BODY */}
      <View style={styles.mainExamWrapper}>
        {/* LEFT CANVAS: Question Content + NTA Action Buttons */}
        <View style={styles.leftQuestionCanvas}>
          {currentQ ? (
            <ScrollView style={styles.questionScroll} contentContainerStyle={styles.questionScrollContent} showsVerticalScrollIndicator={true}>
              {/* Question Subheader: Number, Expand Arrow, Marks */}
              <View style={styles.qSubHeader}>
                <View style={styles.qNumberRow}>
                  <Text style={styles.qNumberLabel}>Question {currentQuestionIndex + 1} of {questions.length}</Text>
                </View>

                <View style={styles.marksBadgeRow}>
                  <View style={styles.positiveMarksBadge}>
                    <Text style={styles.positiveMarksText}>+{currentQ.marks ?? 1} Marks</Text>
                  </View>
                  {/* Same rule as the report engine: deductions apply only when the exam enables them. */}
                  {currentExam.negativeMarkingEnabled && (currentQ.negativeMarks ?? currentExam.negativeMarksPerQuestion) ? (
                    <View style={styles.negativeMarksBadge}>
                      <Text style={styles.negativeMarksText}>-{currentQ.negativeMarks ?? currentExam.negativeMarksPerQuestion} Mark</Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Question Statement */}
              <View style={styles.qStatementBox}>
                <Text style={styles.qStatementText}>{getQuestionText(currentQ)}</Text>
                {currentQ.imageUrl ? (
                  <Image source={{ uri: currentQ.imageUrl }} style={styles.qImage} resizeMode="contain" />
                ) : null}
              </View>

              {/* Options List (1), (2), (3), (4) */}
              <View style={styles.optionsWrapper} accessibilityRole="radiogroup">
                {currentQ.options && currentQ.options.length > 0 ? (
                  currentQ.options.map((rawOpt, optIdx) => {
                    const optObj = normalizeQuestionOption(rawOpt, optIdx);
                    const isSelected = selectedTempAnswer === optObj.text || selectedTempAnswer === optIdx || selectedTempAnswer === rawOpt;
                    const optionNumber = `(${optIdx + 1})`;

                    return (
                      <AnimatedPressable
                        key={optIdx}
                        style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                        onPress={() => pickAnswer(optObj.text)}
                        scaleTo={0.98}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: isSelected }}
                        accessibilityLabel={`Option ${optIdx + 1}: ${optObj.text}`}
                      >
                        <Text style={[styles.optionIndexNumber, isSelected && styles.optionIndexNumberSelected]}>
                          {optionNumber}
                        </Text>
                        <Text style={[styles.optionContentText, isSelected && styles.optionContentTextSelected]}>
                          {optObj.text}
                        </Text>
                      </AnimatedPressable>
                    );
                  })
                ) : (
                  <View>
                    <Text style={styles.numericalPrompt}>Enter numerical response:</Text>
                    <TextInput
                      style={styles.numericalInput}
                      value={selectedTempAnswer === undefined ? "" : String(selectedTempAnswer)}
                      onChangeText={(t) => pickAnswer(t.replace(/[^0-9.\-eE]/g, ""))}
                      keyboardType="decimal-pad"
                      placeholder="Your answer"
                      placeholderTextColor={C.inkMuted}
                      accessibilityLabel={`Numerical answer for question ${currentQuestionIndex + 1}`}
                      maxLength={32}
                    />
                  </View>
                )}
              </View>
            </ScrollView>
          ) : null}

          {/* 3. NTA JEE/NEET ACTION BAR (2x2 GRID ON MOBILE, TIMER BAR, SUBMIT ON RIGHT BOTTOM) */}
          <View style={styles.ntaActionBarContainer}>
            {/* Bottom Timer Bar (Displays clearly near action buttons) */}
            <View style={styles.ntaTimerBar}>
              <View
                style={[styles.bottomTimerPill, remainingSeconds < 300 && styles.timerPillWarning]}
                accessible
                accessibilityRole="timer"
                accessibilityLabel={`Time left ${Math.floor(remainingSeconds / 60)} minutes ${remainingSeconds % 60} seconds`}
              >
                <Clock size={14} color={remainingSeconds < 300 ? C.red500 : C.green600} />
                <Text style={styles.bottomTimerLabel}>TIME LEFT:</Text>
                <Text style={[styles.bottomTimerValue, remainingSeconds < 300 && styles.timerValueWarning]}>
                  {formatTimer(remainingSeconds)}
                </Text>
              </View>
              <Text style={styles.qProgressBadge}>
                {answeredCount + answeredMarkedCount} of {questions.length} answered
              </Text>
            </View>

            {/* Top Action Row: 4 Primary CBT Buttons (2x2 Parallel Grid on Mobile) */}
            {isDesktopWeb ? (
              <View style={styles.ntaButtonRowTop}>
                <AnimatedPressable
                  style={[styles.cbtBtn, styles.cbtBtnSaveNext]}
                  onPress={handleSaveAndNext}
                  scaleTo={0.96}
                >
                  <Text style={styles.cbtBtnTextWhite}>{currentQuestionIndex === questions.length - 1 ? "SAVE & FINISH" : "SAVE & NEXT"}</Text>
                </AnimatedPressable>

                <AnimatedPressable
                  style={[styles.cbtBtn, styles.cbtBtnClear]}
                  onPress={handleClearResponse}
                  scaleTo={0.96}
                >
                  <Text style={styles.cbtBtnTextDark}>CLEAR</Text>
                </AnimatedPressable>

                <AnimatedPressable
                  style={[styles.cbtBtn, styles.cbtBtnSaveMarkReview]}
                  onPress={handleSaveAndMarkForReview}
                  scaleTo={0.96}
                >
                  <Text style={styles.cbtBtnTextWhite}>SAVE & MARK FOR REVIEW</Text>
                </AnimatedPressable>

                <AnimatedPressable
                  style={[styles.cbtBtn, styles.cbtBtnMarkReviewNext]}
                  onPress={handleMarkForReviewAndNext}
                  scaleTo={0.96}
                >
                  <Text style={styles.cbtBtnTextWhite}>MARK FOR REVIEW & NEXT</Text>
                </AnimatedPressable>
              </View>
            ) : (
              <View style={styles.ntaButtonGrid2x2}>
                {/* Row 1 of 2x2 Parallel Grid */}
                <View style={styles.gridRow2x2}>
                  <AnimatedPressable
                    style={[styles.cbtBtn, styles.cbtBtnSaveNext, styles.gridBtn2x2]}
                    containerStyle={styles.gridCell2x2}
                    onPress={handleSaveAndNext}
                    scaleTo={0.96}
                  >
                    <Text style={styles.cbtBtnTextWhite}>{currentQuestionIndex === questions.length - 1 ? "SAVE & FINISH" : "SAVE & NEXT"}</Text>
                  </AnimatedPressable>

                  <AnimatedPressable
                    style={[styles.cbtBtn, styles.cbtBtnClear, styles.gridBtn2x2]}
                    containerStyle={styles.gridCell2x2}
                    onPress={handleClearResponse}
                    scaleTo={0.96}
                  >
                    <Text style={styles.cbtBtnTextDark}>CLEAR</Text>
                  </AnimatedPressable>

                  <AnimatedPressable
                    style={[styles.cbtBtn, styles.cbtPaletteBtn, styles.gridBtn2x2]}
                    containerStyle={styles.gridCell2x2}
                    onPress={() => setMobilePaletteVisible(true)}
                    scaleTo={0.96}
                    accessibilityLabel="Open question palette"
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                      <Grid size={14} color={C.primary} />
                      <Text style={[styles.cbtBtnTextDark, { color: C.primary }]}>PALETTE</Text>
                    </View>
                  </AnimatedPressable>
                </View>

                {/* Row 2 of 2x2 Parallel Grid */}
                <View style={styles.gridRow2x2}>
                  <AnimatedPressable
                    style={[styles.cbtBtn, styles.cbtBtnSaveMarkReview, styles.gridBtn2x2]}
                    containerStyle={styles.gridCell2x2}
                    onPress={handleSaveAndMarkForReview}
                    scaleTo={0.96}
                  >
                    <Text style={styles.cbtBtnTextWhite}>SAVE & MARK REVIEW</Text>
                  </AnimatedPressable>

                  <AnimatedPressable
                    style={[styles.cbtBtn, styles.cbtBtnMarkReviewNext, styles.gridBtn2x2]}
                    containerStyle={styles.gridCell2x2}
                    onPress={handleMarkForReviewAndNext}
                    scaleTo={0.96}
                  >
                    <Text style={styles.cbtBtnTextWhite}>MARK REVIEW & NEXT</Text>
                  </AnimatedPressable>
                </View>
              </View>
            )}

            {/* Bottom Nav Row: Back, Next, Submit — equal widths */}
            <View style={styles.ntaButtonRowBottom}>
              <AnimatedPressable
                style={[styles.cbtNavBtn, currentQuestionIndex === 0 && { opacity: 0.5 }]}
                containerStyle={styles.navCell}
                onPress={handlePrev}
                disabled={currentQuestionIndex === 0}
                scaleTo={0.95}
                accessibilityLabel="Previous question"
              >
                <ChevronLeft size={14} color={C.slate600} />
                <Text style={styles.cbtNavBtnText}>BACK</Text>
              </AnimatedPressable>


              <AnimatedPressable
                style={[styles.cbtNavBtn, currentQuestionIndex === questions.length - 1 && { opacity: 0.5 }]}
                containerStyle={styles.navCell}
                onPress={handleNext}
                disabled={currentQuestionIndex === questions.length - 1}
                scaleTo={0.95}
                accessibilityLabel="Next question"
              >
                <Text style={styles.cbtNavBtnText}>NEXT</Text>
                <ChevronRight size={14} color={C.slate600} />
              </AnimatedPressable>

              <AnimatedPressable
                style={[styles.cbtNavBtn, styles.cbtSubmitBtn]}
                containerStyle={styles.navCell}
                onPress={() => setShowSubmitConfirmModal(true)}
                scaleTo={0.95}
              >
                <Text style={styles.cbtSubmitBtnText}>SUBMIT</Text>
              </AnimatedPressable>
            </View>
          </View>
        </View>

        {/* RIGHT PALETTE (MATCHING SCREENSHOT 2: NTA LEGEND & QUESTION MATRIX) */}
        {isDesktopWeb && (
          <View style={styles.rightPaletteSidebar}>
            {/* Top Legend Box with Dashed Border */}
            <View style={styles.legendBox}>
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={styles.legendBadgeNotVisited}>
                    <Text style={styles.legendBadgeTextDark}>{notVisitedCount}</Text>
                  </View>
                  <Text style={styles.legendItemLabel}>Not Visited</Text>
                </View>

                <View style={styles.legendItem}>
                  <View style={styles.legendBadgeNotAnswered}>
                    <Text style={styles.legendBadgeTextWhite}>{notAnsweredCount}</Text>
                  </View>
                  <Text style={styles.legendItemLabel}>Not Answered</Text>
                </View>
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={styles.legendBadgeAnswered}>
                    <Text style={styles.legendBadgeTextWhite}>{answeredCount}</Text>
                  </View>
                  <Text style={styles.legendItemLabel}>Answered</Text>
                </View>

                <View style={styles.legendItem}>
                  <View style={styles.legendBadgeMarkedReview}>
                    <Text style={styles.legendBadgeTextWhite}>{markedReviewCount}</Text>
                  </View>
                  <Text style={styles.legendItemLabel}>Marked for Review</Text>
                </View>
              </View>

              <View style={[styles.legendRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <View style={[styles.legendItem, { width: "100%" }]}>
                  <View style={styles.legendBadgeAnsweredMarked}>
                    <Text style={styles.legendBadgeTextWhite}>{answeredMarkedCount}</Text>
                    <View style={styles.greenMiniDot} />
                  </View>
                  <Text style={[styles.legendItemLabel, { flex: 1, fontSize: 10.5, lineHeight: 14 }]}>
                    Answered & Marked for Review <Text style={{ fontSize: 9.5, color: C.slate500 }}>(will be considered for evaluation)</Text>
                  </Text>
                </View>
              </View>
            </View>

            {/* Question Palette Number Grid */}
            <View style={styles.matrixContainer}>
              <ScrollView style={styles.matrixScrollView} contentContainerStyle={styles.matrixGridContent} showsVerticalScrollIndicator={true}>
                {questions.map((q, idx) => {
                  const status = getQuestionStatus(q, idx);
                  const isCurrent = idx === currentQuestionIndex;
                  const formattedNum = (idx + 1).toString().padStart(2, "0");

                  return (
                    <TouchableOpacity
                      key={q.id}
                      style={[
                        styles.matrixCell,
                        status === "answered" && styles.matrixCellAnswered,
                        status === "not_answered" && styles.matrixCellNotAnswered,
                        status === "marked_review" && styles.matrixCellMarkedReview,
                        status === "answered_marked" && styles.matrixCellAnsweredMarked,
                        status === "not_visited" && styles.matrixCellNotVisited,
                        isCurrent && styles.matrixCellCurrent,
                      ]}
                      onPress={() => goToQuestion(idx)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Question ${idx + 1}, ${PALETTE_STATUS_LABEL[status]}${isCurrent ? ", current" : ""}`}
                    >
                      <Text
                        style={[
                          styles.matrixCellText,
                          status === "not_visited" && styles.matrixCellTextDark,
                          isCurrent && styles.matrixCellTextCurrent,
                        ]}
                      >
                        {formattedNum}
                      </Text>
                      {status === "answered_marked" && <View style={styles.matrixCellGreenDot} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        )}
      </View>

      {/* 4. CONFIRMATION MODAL */}
      <Modal visible={showSubmitConfirmModal} animationType="fade" transparent={true} onRequestClose={() => setShowSubmitConfirmModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <AlertTriangle color={C.amber500} size={26} />
              <Text style={styles.modalTitleText}>Submit Examination?</Text>
            </View>

            <Text style={styles.modalSubtitle}>
              Please review your question response statistics before submitting:
            </Text>

            <View style={styles.statsSummaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Questions:</Text>
                <Text style={[styles.summaryVal, { color: C.slate900 }]}>{questions.length}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Answered:</Text>
                <Text style={[styles.summaryVal, { color: C.green600 }]}>{answeredCount + answeredMarkedCount}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Not Answered:</Text>
                <Text style={[styles.summaryVal, { color: C.red600 }]}>{notAnsweredCount}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Marked for Review:</Text>
                <Text style={[styles.summaryVal, { color: C.violet600 }]}>{markedReviewCount + answeredMarkedCount}</Text>
              </View>
              <View style={[styles.summaryRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.summaryLabel}>Not Visited:</Text>
                <Text style={[styles.summaryVal, { color: C.slate500 }]}>{notVisitedCount}</Text>
              </View>
            </View>

            <View style={styles.modalActionRow}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowSubmitConfirmModal(false)}>
                <Text style={styles.modalCancelBtnText}>Continue Test</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirmBtn} onPress={() => executeFinalSubmission(false)} disabled={isSubmitting}>
                {isSubmitting ? (
                  <ActivityIndicator color={C.white} />
                ) : (
                  <Text style={styles.modalConfirmBtnText}>Confirm Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 5. SUBMITTING PROGRESS */}
      <Modal visible={submittingModalVisible} animationType="fade" transparent={true} onRequestClose={() => {}}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { alignItems: "center", paddingVertical: 32 }]}>
            <ActivityIndicator size="large" color={C.green600} style={{ marginBottom: 16 }} />
            <Text style={{ fontSize: 18, fontWeight: "900", color: C.slate900, marginBottom: 6 }}>
              Evaluating Examination
            </Text>
            <Text style={{ fontSize: 13, color: C.slate500, marginBottom: 20, textAlign: "center" }}>
              {submittingStepText}
            </Text>
            <View style={{ width: "100%", height: 8, backgroundColor: C.slate200, borderRadius: 4, overflow: "hidden", marginBottom: 10 }}>
              <View style={{ width: `${submittingProgress}%`, height: "100%", backgroundColor: C.green600, borderRadius: 4 }} />
            </View>
            <Text style={{ fontSize: 12, fontWeight: "800", color: C.green600 }}>
              {submittingProgress}% Complete
            </Text>
          </View>
        </View>
      </Modal>

      {/* 6. MOBILE QUESTION PALETTE MODAL */}
      <Modal
        visible={mobilePaletteVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setMobilePaletteVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: "85%", width: "95%", maxWidth: 480, padding: 16 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.slate100 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Grid size={18} color={C.primary} />
                <Text style={{ fontSize: 15, fontWeight: "800", color: C.slate900 }}>Question Palette ({questions.length} Qs)</Text>
              </View>
              <TouchableOpacity onPress={() => setMobilePaletteVisible(false)} activeOpacity={0.7} style={{ padding: 10 }} accessibilityRole="button" accessibilityLabel="Close question palette">
                <X size={20} color={C.slate500} />
              </TouchableOpacity>
            </View>

            {/* Legend (JEE NTA Specification) */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.slate100 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={[styles.legendBadgeNotVisited, { width: 26, height: 24 }]}><Text style={styles.legendBadgeTextDark}>{notVisitedCount}</Text></View>
                <Text style={{ fontSize: 11, color: C.slate600, fontWeight: "600" }}>Not Visited</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={[styles.legendBadgeNotAnswered, { width: 26, height: 24 }]}><Text style={styles.legendBadgeTextWhite}>{notAnsweredCount}</Text></View>
                <Text style={{ fontSize: 11, color: C.slate600, fontWeight: "600" }}>Not Answered</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={[styles.legendBadgeAnswered, { width: 26, height: 24 }]}><Text style={styles.legendBadgeTextWhite}>{answeredCount}</Text></View>
                <Text style={{ fontSize: 11, color: C.slate600, fontWeight: "600" }}>Answered</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={[styles.legendBadgeMarkedReview, { width: 26, height: 26 }]}><Text style={styles.legendBadgeTextWhite}>{markedReviewCount}</Text></View>
                <Text style={{ fontSize: 11, color: C.slate600, fontWeight: "600" }}>Marked for Review</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, width: "100%" }}>
                <View style={[styles.legendBadgeAnsweredMarked, { width: 26, height: 26 }]}>
                  <Text style={styles.legendBadgeTextWhite}>{answeredMarkedCount}</Text>
                  <View style={styles.greenMiniDot} />
                </View>
                <Text style={{ fontSize: 10.5, color: C.slate600, fontWeight: "600", flex: 1 }}>
                  Answered & Marked for Review <Text style={{ fontSize: 9, color: C.inkMuted }}>(will be evaluated)</Text>
                </Text>
              </View>
            </View>

            {/* Grid */}
            <ScrollView style={{ maxHeight: 300, marginVertical: 12 }} contentContainerStyle={styles.matrixGridContent}>
              {questions.map((q, idx) => {
                const status = getQuestionStatus(q, idx);
                const isCurrent = idx === currentQuestionIndex;
                const formattedNum = (idx + 1).toString().padStart(2, "0");

                return (
                  <TouchableOpacity
                    key={q.id}
                    style={[
                      styles.matrixCell,
                      status === "answered" && styles.matrixCellAnswered,
                      status === "not_answered" && styles.matrixCellNotAnswered,
                      status === "marked_review" && styles.matrixCellMarkedReview,
                      status === "answered_marked" && styles.matrixCellAnsweredMarked,
                      status === "not_visited" && styles.matrixCellNotVisited,
                      isCurrent && styles.matrixCellCurrent,
                    ]}
                    onPress={() => {
                      goToQuestion(idx);
                      setMobilePaletteVisible(false);
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`Question ${idx + 1}, ${PALETTE_STATUS_LABEL[status]}${isCurrent ? ", current" : ""}`}
                  >
                    <Text
                      style={[
                        styles.matrixCellText,
                        status === "not_visited" && styles.matrixCellTextDark,
                        isCurrent && styles.matrixCellTextCurrent,
                      ]}
                    >
                      {formattedNum}
                    </Text>
                    {status === "answered_marked" && <View style={styles.matrixCellGreenDot} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[styles.cbtBtn, styles.cbtBtnSaveNext, { width: "100%", justifyContent: "center", paddingVertical: 12, borderRadius: 8 }]}
              onPress={() => setMobilePaletteVisible(false)}
            >
              <Text style={[styles.cbtBtnTextWhite, { fontSize: 13 }]}>Back to Question</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  numericalInput: {
    marginTop: 10,
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: C.indigo200,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 18,
    fontWeight: "600",
    color: C.slate900,
    backgroundColor: C.white,
  },
  saveStatusText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: C.slate300,
    marginLeft: "auto",
    flexShrink: 1,
    textAlign: "right",
  },
  saveStatusSaved: {
    color: C.green400,
  },
  saveStatusOffline: {
    color: C.amber400,
  },
  ntaContainer: {
    flex: 1,
    width: "100%",
    height: "100vh" as any,
    backgroundColor: C.white,
    display: "flex",
    flexDirection: "column",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: C.canvas,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: C.slate600,
    fontWeight: "700",
  },

  // HEADER STYLES (With safe camera notch spacing on phone)
  ntaHeader: {
    paddingTop: Platform.OS === "android" ? 38 : Platform.OS === "ios" ? 44 : 10,
    paddingBottom: 10,
    minHeight: Platform.OS === "android" ? 82 : Platform.OS === "ios" ? 88 : 52,
    backgroundColor: C.slate900,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: C.slate700,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  ntaHeaderMobile: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 12,
    paddingBottom: 16,
  },
  examTitleMobile: {
    fontSize: 19,
    fontWeight: "800",
    color: C.white,
    lineHeight: 25,
  },
  exitBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.slate800,
    borderWidth: 1,
    borderColor: C.slate600,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  exitBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: C.white,
  },
  examTitleText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: C.canvas,
    letterSpacing: -0.2,
    flex: 1,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.slate800,
    borderWidth: 1,
    borderColor: C.slate700,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timerPillWarning: {
    backgroundColor: "#450A0A",
    borderColor: C.red800,
  },
  timerLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: C.inkMuted,
  },
  timerValue: {
    fontSize: 13,
    fontWeight: "900",
    color: C.green500,
    fontFamily: Platform.OS === "web" ? "monospace" : undefined,
  },
  timerValueWarning: {
    color: C.red500,
  },
  mobilePaletteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.white,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: C.slate300,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  mobilePaletteBtnText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: C.slate900,
  },
  fullscreenBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: C.slate800,
  },
  ntaTimerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.white,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.slate200,
    marginBottom: 4,
  },
  bottomTimerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bottomTimerLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: C.slate500,
  },
  bottomTimerValue: {
    fontSize: 13.5,
    fontWeight: "900",
    color: C.green600,
    fontFamily: Platform.OS === "web" ? "monospace" : undefined,
  },
  qProgressBadge: {
    fontSize: 11,
    fontWeight: "800",
    color: C.primary,
  },

  // MAIN SPLIT PANE
  mainExamWrapper: {
    flex: 1,
    flexDirection: "row",
    height: "calc(100vh - 52px)" as any,
  },

  // LEFT QUESTION CANVAS
  leftQuestionCanvas: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    borderRightWidth: 1,
    borderRightColor: C.slate200,
    backgroundColor: C.white,
  },
  questionScroll: {
    flex: 1,
  },
  questionScrollContent: {
    padding: 24,
    paddingTop: 32,
  },
  qSubHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1.5,
    borderBottomColor: C.slate200,
    paddingBottom: 12,
    marginBottom: 16,
  },
  qNumberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  qNumberLabel: {
    fontSize: 18,
    fontWeight: "900",
    color: C.slate900,
  },
  marksBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  positiveMarksBadge: {
    backgroundColor: C.emerald50,
    borderWidth: 1,
    borderColor: C.emerald200,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  positiveMarksText: {
    fontSize: 11,
    fontWeight: "800",
    color: C.emerald800,
  },
  negativeMarksBadge: {
    backgroundColor: C.red50,
    borderWidth: 1,
    borderColor: C.red200,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  negativeMarksText: {
    fontSize: 11,
    fontWeight: "800",
    color: C.red800,
  },
  qStatementBox: {
    marginBottom: 24,
  },
  qStatementText: {
    fontSize: 17,
    fontWeight: "600",
    color: C.slate900,
    lineHeight: 27,
  },
  qImage: {
    width: "100%",
    height: 220,
    marginTop: 14,
    borderRadius: 8,
  },
  optionsWrapper: {
    gap: 12,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.slate200,
    backgroundColor: C.white,
  },
  optionRowSelected: {
    backgroundColor: C.blue50,
    borderColor: C.sky600,
  },
  optionIndexNumber: {
    fontSize: 14,
    fontWeight: "900",
    color: C.slate700,
    width: 32,
  },
  optionIndexNumberSelected: {
    color: C.sky600,
  },
  optionContentText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: C.slate900,
  },
  optionContentTextSelected: {
    fontWeight: "700",
    color: C.slate900,
  },
  numericalPrompt: {
    fontSize: 13,
    color: C.slate500,
    fontStyle: "italic",
  },

  // NTA BUTTON ROWS (2x2 GRID & GREEN SUBMIT)
  ntaActionBarContainer: {
    borderTopWidth: 2,
    borderTopColor: C.slate200,
    backgroundColor: C.canvas,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  ntaButtonRowTop: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  ntaButtonGrid2x2: {
    gap: 8,
    width: "100%",
  },
  gridRow2x2: {
    flexDirection: "row",
    gap: 8,
    width: "100%",
  },
  gridCell2x2: {
    flex: 1,
  },
  gridBtn2x2: {
    minHeight: 44,
  },
  cbtBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  cbtBtnSaveNext: {
    backgroundColor: C.green600,
    borderWidth: 1,
    borderColor: "#15803D",
  },
  cbtBtnClear: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.slate300,
  },
  cbtBtnSaveMarkReview: {
    backgroundColor: "#6B21A8",
    borderWidth: 1,
    borderColor: "#581C87",
  },
  cbtBtnMarkReviewNext: {
    backgroundColor: C.blue600,
    borderWidth: 1,
    borderColor: "#1D4ED8",
  },
  cbtBtnTextWhite: {
    fontSize: 11,
    fontWeight: "900",
    color: C.white,
    letterSpacing: 0.4,
    textAlign: "center",
  },
  cbtBtnTextDark: {
    fontSize: 11,
    fontWeight: "900",
    color: C.slate900,
    letterSpacing: 0.4,
    textAlign: "center",
  },
  ntaButtonRowBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.slate200,
  },
  navCell: {
    flex: 1,
  },
  cbtNavBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: 44,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.slate300,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  cbtPaletteBtn: {
    backgroundColor: C.white,
    borderColor: C.primary,
    borderWidth: 1.5,
  },
  cbtNavBtnText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: C.slate600,
  },
  cbtSubmitBtn: {
    backgroundColor: C.green600,
    borderWidth: 1.5,
    borderColor: "#15803D",
    borderRadius: 6,
    shadowColor: C.green600,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  cbtSubmitBtnText: {
    fontSize: 12,
    fontWeight: "900",
    color: C.white,
    letterSpacing: 0.8,
  },

  // RIGHT PALETTE SIDEBAR
  rightPaletteSidebar: {
    width: 320,
    backgroundColor: C.white,
    display: "flex",
    flexDirection: "column",
    padding: 14,
    gap: 14,
  },
  legendBox: {
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 8,
    padding: 12,
    gap: 10,
    backgroundColor: C.canvas,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.slate100,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    width: "48%",
  },
  legendItemLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: C.slate700,
  },
  legendBadgeNotVisited: {
    width: 32,
    height: 28,
    borderRadius: 4,
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.slate300,
    alignItems: "center",
    justifyContent: "center",
  },
  legendBadgeNotAnswered: {
    width: 32,
    height: 28,
    borderTopRightRadius: 12,
    borderBottomLeftRadius: 12,
    borderTopLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: "#E03E1A",
    alignItems: "center",
    justifyContent: "center",
  },
  legendBadgeAnswered: {
    width: 32,
    height: 28,
    borderTopLeftRadius: 12,
    borderBottomRightRadius: 12,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 3,
    backgroundColor: C.green600,
    alignItems: "center",
    justifyContent: "center",
  },
  legendBadgeMarkedReview: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#6B21A8",
    alignItems: "center",
    justifyContent: "center",
  },
  legendBadgeAnsweredMarked: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#6B21A8",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  greenMiniDot: {
    position: "absolute",
    bottom: -1,
    right: -1,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: C.green500,
    borderWidth: 1.5,
    borderColor: C.white,
  },
  legendBadgeTextWhite: {
    fontSize: 11,
    fontWeight: "900",
    color: C.white,
  },
  legendBadgeTextDark: {
    fontSize: 11,
    fontWeight: "900",
    color: C.slate700,
  },

  // QUESTION MATRIX GRID
  matrixContainer: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 8,
    overflow: "hidden",
  },
  matrixScrollView: {
    flex: 1,
  },
  matrixGridContent: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    padding: 10,
  },
  matrixCell: {
    width: 44,
    height: 38,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: C.slate300,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  matrixCellNotVisited: {
    backgroundColor: C.white,
    borderColor: C.slate300,
    borderRadius: 4,
  },
  matrixCellAnswered: {
    backgroundColor: C.green600,
    borderColor: "#15803D",
    borderTopLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 3,
  },
  matrixCellNotAnswered: {
    backgroundColor: "#E03E1A",
    borderColor: "#C23314",
    borderTopRightRadius: 14,
    borderBottomLeftRadius: 14,
    borderTopLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  matrixCellMarkedReview: {
    backgroundColor: "#6B21A8",
    borderColor: "#581C87",
    borderRadius: 999,
    width: 40,
    height: 40,
  },
  matrixCellAnsweredMarked: {
    backgroundColor: "#6B21A8",
    borderColor: "#581C87",
    borderRadius: 999,
    width: 40,
    height: 40,
  },
  matrixCellCurrent: {
    borderWidth: 2.5,
    borderColor: C.blue600,
  },
  matrixCellGreenDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.green500,
    borderWidth: 1.5,
    borderColor: C.white,
  },
  matrixCellText: {
    fontSize: 12,
    fontWeight: "900",
    color: C.white,
  },
  matrixCellTextDark: {
    color: C.slate700,
  },
  matrixCellTextCurrent: {
    fontWeight: "900",
  },

  // MODAL STYLES
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 24,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 6,
  },
  modalTitleText: {
    fontSize: 18,
    fontWeight: "900",
    color: C.slate900,
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: C.slate500,
    marginBottom: 16,
  },
  statsSummaryCard: {
    backgroundColor: C.canvas,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.slate200,
    padding: 12,
    marginBottom: 20,
    gap: 6,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: C.slate100,
  },
  summaryLabel: {
    fontSize: 12,
    color: C.slate600,
    fontWeight: "600",
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: "900",
  },
  modalActionRow: {
    flexDirection: "row",
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.slate300,
    backgroundColor: C.white,
  },
  modalCancelBtnText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: C.slate900,
  },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: C.green500,
  },
  modalConfirmBtnText: {
    fontSize: 12.5,
    fontWeight: "900",
    color: C.white,
  },
});
