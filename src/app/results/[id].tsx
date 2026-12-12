import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Alert,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuthStore } from "../../stores/auth-store";
import { showZeeAlert } from "../../stores/alert-store";
import {
  getStudentReport,
  ensureWeakTopicInsights,
  getStudyResources,
  saveTeacherReviewToReport,
  requestStudyResourceFromTeacher,
  getBoardForecastForSubject,
  getStudentReportsList,
} from "../../services/firestore";
import type { Report, TeacherReview } from "../../types";
import {
  Award,
  CheckCircle2,
  XCircle,
  Clock,
  Target,
  ChevronLeft,
  Home,
  BrainCircuit,
  Lightbulb,
  FileText,
  Video,
  AlertTriangle,
  PlayCircle,
  HelpCircle,
  Edit3,
  Save,
  MessageSquare,
  Check,
  RefreshCw,
  Filter,
  Send,
  BookOpen,
} from "lucide-react-native";

import {
  generateTeacherAIReportAnalysis,
  type ReportInsightResult,
  type StruggledConceptInsight,
} from "../../services/ai";
import { resolveOptionText } from "../../utils/answer-evaluator";
import {
  deriveAcademicProblemDiagnosis,
  deriveMathProblemDiagnosis,
} from "../../utils/math-diagnostics";
import { AnimatedPressable } from "../../components/AnimatedPressable";
import {
  deriveFactualTopicBreakdown,
  matchResourcesLocally,
  filterEligibleResources,
  type WeakTopicAnalysis,
} from "../../services/weak-topic-resource-engine";
import {
  ResourceViewerModal,
  type ResourceItem,
} from "../../components/ResourceViewerModal";
import BoardForecastCard from "../../components/BoardForecastCard";
import AiReviewPointers from "../../components/AiReviewPointers";
import {
  generateReportPointers,
  type ReportPointers,
} from "../../services/report-pointers-engine";
import type {
  SubjectAssessmentProfile,
  BoardForecastSnapshot,
  SubjectForecastRecord,
} from "../../types/forecast";
import ReportPdfButton from "../../components/ReportPdfButton";
import { C } from "../../constants/tokens";

export default function ResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && width >= 860;

  const [report, setReport] = useState<Report | null>(null);
  const [aiInsight, setAiInsight] = useState<ReportInsightResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  // Weak topic resources state
  const [weakTopicsData, setWeakTopicsData] = useState<WeakTopicAnalysis[]>([]);
  const [selectedResource, setSelectedResource] = useState<ResourceItem | null>(null);
  const [viewerVisible, setViewerVisible] = useState(false);

  // Teacher Remarks & Review State
  const [overallRemark, setOverallRemark] = useState("");
  const [topicRemarks, setTopicRemarks] = useState<Record<string, string>>({});
  const [questionRemarks, setQuestionRemarks] = useState<Record<string, string>>({});
  const [isEditingAi, setIsEditingAi] = useState(false);
  const [editedAiReviewPointers, setEditedAiReviewPointers] = useState("");
  const [editedAiWeakTopics, setEditedAiWeakTopics] = useState("");
  const [editedAiStrongTopics, setEditedAiStrongTopics] = useState("");
  const [editedAiGaps, setEditedAiGaps] = useState("");
  const [editedAiAdvice, setEditedAiAdvice] = useState("");
  const [isAiEditedByTeacher, setIsAiEditedByTeacher] = useState(false);

  // Save State
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const isTeacherOrAdmin =
    user?.role === "teacher" || user?.role === "admin" || user?.role === "superadmin";
  const isSuperAdminOrAdmin = user?.role === "superadmin" || user?.role === "admin";
  const [presentationMode, setPresentationMode] = useState<"student" | "faculty">(
    user?.role === "student" ? "student" : "faculty"
  );

  // Filter & Interactive Resource Request State
  const [questionFilter, setQuestionFilter] = useState<"all" | "correct" | "incorrect" | "unanswered">("all");
  const [requestedTopics, setRequestedTopics] = useState<Set<string>>(new Set());
  const [requestingTopic, setRequestingTopic] = useState<string | null>(null);

  const handleAskTeacher = async (topic: string) => {
    if (!user || !report) return;
    setRequestingTopic(topic);
    try {
      const res = await requestStudyResourceFromTeacher(
        user,
        topic,
        (report as any).subject || report.examTitle,
        report.examTitle,
        report.id
      );
      if (res.success) {
        setRequestedTopics((prev) => new Set(prev).add(topic));
        showZeeAlert(
          "Request Sent to Faculty",
          `Your teacher has been notified that you need revision study material for "${topic}".`,
          [{ text: "OK" }],
          "request_sent"
        );
      } else {
        showZeeAlert("Notice", res.error || "Unable to send notification at this time.", [{ text: "OK" }], "info");
      }
    } catch (err: any) {
      console.error("Ask teacher error:", err);
      showZeeAlert("Notice", "Could not send notification. Please try again.", [{ text: "OK" }], "error");
    } finally {
      setRequestingTopic(null);
    }
  };

  // ── Board Preparation Forecast & AI Review Pointers (additive; report stays usable if this fails) ──
  const [forecastSnap, setForecastSnap] = useState<BoardForecastSnapshot | null>(null);
  const [forecastProfile, setForecastProfile] = useState<SubjectAssessmentProfile | null>(null);
  const [forecastRecord, setForecastRecord] = useState<SubjectForecastRecord | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [reportPointers, setReportPointers] = useState<ReportPointers | null>(null);
  const [pointersLoading, setPointersLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadForecastAndPointers() {
      if (!report || !report.studentId || !report.subject) return;
      setForecastLoading(true);
      setPointersLoading(true);
      try {
        const allReports = await getStudentReportsList(report.studentId);
        const res = await getBoardForecastForSubject(
          report.studentId,
          { subject: report.subject as string, grade: report.grade, board: report.board },
          { reports: allReports }
        );
        if (!cancelled) {
          setForecastSnap(res.snapshot);
          setForecastProfile(res.profile);
          setForecastRecord(res.record);
        }

        // Generate evidence-grounded AI review pointers
        try {
          const ptrs = await generateReportPointers(report, allReports);
          if (!cancelled) {
            setReportPointers(ptrs);
          }
        } catch (pErr) {
          console.warn("[ZeePrep] AI Review pointers notice:", pErr);
        }
      } catch (e) {
        console.warn("[ZeePrep] Forecast load notice (report still usable):", e);
      } finally {
        if (!cancelled) {
          setForecastLoading(false);
          setPointersLoading(false);
        }
      }
    }
    loadForecastAndPointers();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report?.id, report?.studentId, report?.subject]);

  useEffect(() => {
    async function loadReport() {
      if (!id) return;
      setLoading(true);
      console.log("[ZeePrep Results] Loading report for ID:", id, "userRole:", user?.role);

      // Retry up to 3 times with increasing delays to handle Firestore write propagation
      let data: Report | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        data = await getStudentReport(id as string, user?.uid);
        if (data) break;
        console.log(`[ZeePrep Results] Attempt ${attempt + 1} returned null, retrying in ${(attempt + 1) * 1500}ms...`);
        await new Promise((r) => setTimeout(r, (attempt + 1) * 1500));
      }

      if (data) data = await ensureWeakTopicInsights(data, user ?? null);
      setReport(data);
      setLoading(false);

      if (data) {
        // Initialize Teacher Review and Remarks if present
        const tr = data.teacherReview;
        if (tr) {
          setOverallRemark(tr.overallRemark || data.teacherRemarks || "");
          setTopicRemarks(tr.topicRemarks || {});
          setQuestionRemarks(tr.questionRemarks || {});
          if (tr.updatedAt) {
            setLastSavedTime(
              new Date(tr.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            );
          }
        } else if (data.teacherRemarks) {
          setOverallRemark(data.teacherRemarks);
        }

        // Resolve weak topic insights (ensure no generic subject-name repeats like "Physics")
        const isGeneric = (t: string | undefined) => {
          const normT = String(t || "").trim().toLowerCase();
          const normS = String((data as any).subject || data.examTitle || "").trim().toLowerCase();
          return (
            !normT ||
            normT === normS ||
            normT === "physics" && normS === "physics" ||
            normT === "general" ||
            normT === "general concept" ||
            normT === "undefined" ||
            normT === "core concepts"
          );
        };

        const hasGenericTopic =
          !Array.isArray(data.weakTopicInsights) ||
          data.weakTopicInsights.length === 0 ||
          data.weakTopicInsights.some((w: any) => isGeneric(w?.topic));

        if (!hasGenericTopic && Array.isArray(data.weakTopicInsights)) {
          setWeakTopicsData(data.weakTopicInsights);
        } else {
          // Robust derivation: Extract exact chapter/concept per question using question NLP
          try {
            const topicBreakdowns = deriveFactualTopicBreakdown(data);
            const weakItems = topicBreakdowns.filter((t) => t.isWeak);
            if (weakItems.length > 0) {
              const studentCtx = {
                grade: data.grade || "10",
                subject: (data as any).subject || data.examTitle || "General",
                schoolId: (data as any).schoolId || "",
                section: data.section || "",
              };
              const availableResources = await getStudyResources(user, (data as any).subject);
              const eligibleResources = filterEligibleResources(availableResources, studentCtx);
              const derived: WeakTopicAnalysis[] = weakItems.map((wt) => ({
                topic: wt.topic,
                accuracy: wt.accuracy,
                totalQuestions: wt.totalQuestions,
                correctCount: wt.correctCount,
                wrongCount: wt.wrongCount,
                unansweredCount: wt.unansweredCount,
                diagnosis: `Needs structured practice and concept review in ${wt.topic} (${wt.accuracy}% accuracy).`,
                evidence: wt.incorrectQuestions.map((iq) => `Missed Question ${iq.questionNumber}`),
                recommendedResources: matchResourcesLocally(wt, eligibleResources),
              }));
              setWeakTopicsData(derived);
            } else {
              setWeakTopicsData([]);
            }
          } catch (deriveErr) {
            console.warn("[ZeePrep Results] Notice deriving local weak topics:", deriveErr);
          }
        }

        // Handle AI Analysis for Teacher / Admin
        if (isTeacherOrAdmin) {
          // Check if teacher has previously edited AI insights
          if (tr?.aiInsights?.editedByTeacher && tr.aiInsights.current) {
            const currentInsight = tr.aiInsights.current;
            setAiInsight(currentInsight);
            setIsAiEditedByTeacher(true);
            setEditedAiReviewPointers(
              Array.isArray(currentInsight.reviewPointers) ? currentInsight.reviewPointers.join("\n") : ""
            );
            setEditedAiWeakTopics(
              Array.isArray(currentInsight.weakTopics) ? currentInsight.weakTopics.join(", ") : ""
            );
            setEditedAiStrongTopics(
              Array.isArray(currentInsight.strongTopics) ? currentInsight.strongTopics.join(", ") : ""
            );
            setEditedAiGaps(
              Array.isArray(currentInsight.conceptualGaps) ? currentInsight.conceptualGaps.join("\n") : ""
            );
            setEditedAiAdvice(
              Array.isArray(currentInsight.actionableAdvice) ? currentInsight.actionableAdvice.join("\n") : ""
            );
          } else if ((data as any).aiInsight) {
            const insight = (data as any).aiInsight;
            setAiInsight(insight);
            setEditedAiReviewPointers(
              Array.isArray(insight.reviewPointers) ? insight.reviewPointers.join("\n") : ""
            );
            setEditedAiWeakTopics(
              Array.isArray(insight.weakTopics) ? insight.weakTopics.join(", ") : ""
            );
            setEditedAiStrongTopics(
              Array.isArray(insight.strongTopics) ? insight.strongTopics.join(", ") : ""
            );
            setEditedAiGaps(
              Array.isArray(insight.conceptualGaps) ? insight.conceptualGaps.join("\n") : ""
            );
            setEditedAiAdvice(
              Array.isArray(insight.actionableAdvice) ? insight.actionableAdvice.join("\n") : ""
            );
          } else {
            // Generate AI insights once if not already saved
            setAiLoading(true);
            try {
              const insight = await generateTeacherAIReportAnalysis(data);
              setAiInsight(insight);
              setEditedAiReviewPointers(
                Array.isArray(insight.reviewPointers) ? insight.reviewPointers.join("\n") : ""
              );
              setEditedAiWeakTopics(
                Array.isArray(insight.weakTopics) ? insight.weakTopics.join(", ") : ""
              );
              setEditedAiStrongTopics(
                Array.isArray(insight.strongTopics) ? insight.strongTopics.join(", ") : ""
              );
              setEditedAiGaps(
                Array.isArray(insight.conceptualGaps) ? insight.conceptualGaps.join("\n") : ""
              );
              setEditedAiAdvice(
                Array.isArray(insight.actionableAdvice) ? insight.actionableAdvice.join("\n") : ""
              );
            } catch (e) {
              console.warn("Report insight error:", e);
            } finally {
              setAiLoading(false);
            }
          }
        }
      }
    }

    loadReport();
  }, [id, user, isTeacherOrAdmin]);

  const handleOpenResource = (res: any) => {
    if (!res || (!res.url && !res.resourceId && !res.id)) {
      showZeeAlert("Resource Unavailable", "The requested study resource could not be found or has an invalid link.", [{ text: "OK" }], "warning");
      return;
    }
    setSelectedResource({
      id: res.resourceId || res.id,
      title: res.title || "Study Resource",
      url: res.url || "",
      type: res.type || "pdf",
      format: res.type || "pdf",
      displayType: (res.type || "pdf").toUpperCase(),
      subject: res.subject || (report as any)?.subject || report?.examTitle || "Study Material",
    });
    setViewerVisible(true);
  };

  const handleSaveTeacherReview = async () => {
    if (!report || !user) return;
    setIsSaving(true);
    setSaveMessage(null);

    try {
      // Build structured current AI insights
      const currentAiStructure: ReportInsightResult = {
        reviewPointers: editedAiReviewPointers
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        strongTopics: editedAiStrongTopics
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        weakTopics: editedAiWeakTopics
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        conceptualGaps: editedAiGaps
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        actionableAdvice: editedAiAdvice
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        recommendation: editedAiAdvice.trim() || aiInsight?.recommendation || "Focus on targeted practice for identified weak areas.",
      };

      const reviewPayload: TeacherReview = {
        overallRemark: overallRemark.trim(),
        topicRemarks,
        questionRemarks,
        aiInsights: {
          original: report.teacherReview?.aiInsights?.original || aiInsight || {},
          current: currentAiStructure,
          editedByTeacher: true,
          editedBy: user.uid,
          editedByName: user.name || "Faculty Member",
          editedAt: new Date().toISOString(),
          aiModel: "gemini-2.5-flash",
        },
      };

      const res = await saveTeacherReviewToReport(report.id, reviewPayload, user);

      if (res.success) {
        setIsAiEditedByTeacher(true);
        setIsEditingAi(false);
        setAiInsight(currentAiStructure);
        setHasUnsavedChanges(false);
        const timeNow = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        setLastSavedTime(timeNow);
        setSaveMessage({ type: "success", text: `✓ Changes saved permanently (${timeNow})` });
        if (res.updatedReport) setReport(res.updatedReport);
      } else {
        setSaveMessage({ type: "error", text: res.error || "Unable to save changes. Please try again." });
      }
    } catch (err: any) {
      console.error("Save teacher review exception:", err);
      setSaveMessage({ type: "error", text: err?.message || "Failed to save teacher review to Firebase." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleBackNavigation = () => {
    if (hasUnsavedChanges && isFacultyViewActive) {
      showZeeAlert(
        "Unsaved Changes",
        "You have modified teacher remarks or AI insights. Do you want to save before leaving?",
        [
          { text: "Discard", style: "destructive", onPress: () => router.back() },
          { text: "Save Now", onPress: () => handleSaveTeacherReview() },
        ],
        "warning"
      );
    } else {
      router.back();
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={C.primary} />
        <Text style={styles.loadingText}>Loading Academic Report...</Text>
      </View>
    );
  }

  if (!report) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.emptyText}>Report not found or not yet processed.</Text>
        <TouchableOpacity style={styles.backHomeBtn} onPress={() => router.replace("/(tabs)")}>
          <Home color={C.white} size={18} />
          <Text style={styles.backHomeText}>Return to Dashboard</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isFacultyViewActive = isTeacherOrAdmin && presentationMode === "faculty";

  // Calculations & Formatters
  const totalQuestions = report.totalQuestions || 0;
  const correctCount = report.correctAnswers || 0;
  const wrongCount = report.incorrectAnswers || 0;
  const unansweredCount =
    (report as any).unansweredCount !== undefined
      ? (report as any).unansweredCount
      : Math.max(0, totalQuestions - (correctCount + wrongCount));
  const attemptedCount = correctCount + wrongCount;

  const totalSecs = Math.max(0, report.timeSpentSeconds || 0);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const totalTimeDisplay = mins > 0 ? `${mins} min${secs > 0 ? ` ${secs}s` : ""}` : `${secs}s`;

  const avgSecsPerQ = totalQuestions > 0 ? Math.round(totalSecs / totalQuestions) : 0;
  const avgMins = Math.floor(avgSecsPerQ / 60);
  const avgSecs = avgSecsPerQ % 60;
  const avgTimeDisplay = avgMins > 0 ? `${avgMins}m ${avgSecs}s` : `${avgSecs}s`;

  // Performance Rating calculation
  const percentage = report.percentage || 0;
  const performanceLabel =
    percentage >= 85
      ? "Excellent Performance"
      : percentage >= 70
      ? "Good Performance"
      : percentage >= 50
      ? "Satisfactory Performance"
      : "Needs Revision";

  // Format date
  const submittedDate = report.createdAt
    ? new Date(report.createdAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  const subjectName = (report.subject || (report as any).examSubject || "Academic Assessment").toUpperCase();
  const forecastWidth = Math.max(
    260,
    (isDesktopWeb ? Math.min(1200, width) - 64 : width - 24) - 32
  );
  const examTitleName = report.examTitle || "Chapter Assessment";
  const gradeDisplay = report.grade
    ? report.grade.toLowerCase().includes("class") || report.grade.toLowerCase().includes("grade")
      ? report.grade
      : `Class ${report.grade}`
    : "Class 10";

  const renderQuestionAnalysisSection = (isTeacherMode: boolean) => {
    const allQuestions = report?.detailedAnalysis || [];
    const filteredQuestions = allQuestions.filter((q) => {
      const isAnsEmpty = !q.studentAnswer || String(q.studentAnswer).trim() === "";
      const isCorrect = Boolean(q.isCorrect);
      if (questionFilter === "correct") return isCorrect;
      if (questionFilter === "incorrect") return !isCorrect && !isAnsEmpty;
      if (questionFilter === "unanswered") return isAnsEmpty;
      return true;
    });

    return (
      <View style={styles.cardSection}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.cardSectionTitle}>
            {isTeacherMode ? "QUESTION-BY-QUESTION DIAGNOSTIC ANALYSIS" : "QUESTION-BY-QUESTION REVIEW"}
          </Text>
          <Text style={styles.questionCountSub}>
            {filteredQuestions.length} of {allQuestions.length} Questions
          </Text>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterTabsRow}>
          <TouchableOpacity
            style={[styles.filterTab, questionFilter === "all" && styles.filterTabActive]}
            onPress={() => setQuestionFilter("all")}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterTabText, questionFilter === "all" && styles.filterTabTextActive]}>
              All ({allQuestions.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterTab, questionFilter === "correct" && styles.filterTabActiveCorrect]}
            onPress={() => setQuestionFilter("correct")}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterTabText, questionFilter === "correct" && styles.filterTabTextActiveCorrect]}>
              ✓ Correct ({correctCount})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterTab, questionFilter === "incorrect" && styles.filterTabActiveIncorrect]}
            onPress={() => setQuestionFilter("incorrect")}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterTabText, questionFilter === "incorrect" && styles.filterTabTextActiveIncorrect]}>
              ✕ Wrong ({wrongCount})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterTab, questionFilter === "unanswered" && styles.filterTabActiveUnanswered]}
            onPress={() => setQuestionFilter("unanswered")}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterTabText, questionFilter === "unanswered" && styles.filterTabTextActiveUnanswered]}>
              ― Skipped ({unansweredCount})
            </Text>
          </TouchableOpacity>
        </View>

        {filteredQuestions.length > 0 ? (
          <View style={styles.questionStack}>
            {filteredQuestions.map((qItem, fIdx) => {
              const originalIndex = allQuestions.findIndex((q) => q === qItem);
              const qIdx = originalIndex >= 0 ? originalIndex : fIdx;
              const isAnsEmpty = !qItem.studentAnswer || String(qItem.studentAnswer).trim() === "";
              const isCorrect = Boolean(qItem.isCorrect);
              const qWeight = qItem.marks !== undefined && qItem.marks !== null ? qItem.marks : (qItem.maxMarks || 2);
              const awarded = isCorrect ? qWeight : 0;

              const resolvedStudent = isAnsEmpty
                ? "― Not Attempted / Skipped"
                : resolveOptionText(qItem.studentAnswer, qItem, true);
              const resolvedCorrect = resolveOptionText(qItem.correctAnswer, qItem, true);
              const qKey = qItem.questionId || String(qIdx);

              return (
                <View
                  key={qKey}
                  style={[
                    styles.responsiveQCard,
                    isCorrect
                      ? styles.qCardCorrect
                      : isAnsEmpty
                      ? styles.qCardUnattempted
                      : styles.qCardIncorrect,
                  ]}
                >
                  {/* Header */}
                  <View style={styles.qCardHeader}>
                    <View style={styles.qNumberBadge}>
                      <Text style={styles.qNumberText}>Question {qIdx + 1}</Text>
                      {qItem.topic ? (
                        <View style={styles.topicMiniTag}>
                          <Text style={styles.topicMiniTagText} numberOfLines={1}>
                            {qItem.topic}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <View
                      style={[
                        styles.qResultPill,
                        isCorrect
                          ? styles.pillCorrect
                          : isAnsEmpty
                          ? styles.pillUnattempted
                          : styles.pillIncorrect,
                      ]}
                    >
                      <Text
                        style={[
                          styles.qResultText,
                          isCorrect
                            ? styles.pillTextCorrect
                            : isAnsEmpty
                            ? styles.pillTextUnattempted
                            : styles.pillTextIncorrect,
                        ]}
                      >
                        {isCorrect
                          ? `✓ Correct (+${awarded} / ${qWeight})`
                          : isAnsEmpty
                          ? `― Unanswered (0 / ${qWeight})`
                          : `✕ Wrong (0 / ${qWeight})`}
                      </Text>
                    </View>
                  </View>

                  {/* Question Prompt */}
                  <Text style={styles.questionPromptText}>{qItem.questionText}</Text>

                  {/* Answers Stack */}
                  <View style={styles.answersContainer}>
                    {/* Student Answer */}
                    <View
                      style={[
                        styles.answerBox,
                        isCorrect
                          ? styles.answerBoxCorrect
                          : isAnsEmpty
                          ? styles.answerBoxUnanswered
                          : styles.answerBoxIncorrect,
                      ]}
                    >
                      <View style={styles.answerBoxHeader}>
                        {isCorrect ? (
                          <CheckCircle2 size={15} color={C.emerald600} />
                        ) : isAnsEmpty ? (
                          <HelpCircle size={15} color={C.slate500} />
                        ) : (
                          <XCircle size={15} color={C.red600} />
                        )}
                        <Text
                          style={[
                            styles.answerBoxLabel,
                            isCorrect
                              ? styles.answerBoxLabelCorrect
                              : isAnsEmpty
                              ? styles.answerBoxLabelUnanswered
                              : styles.answerBoxLabelIncorrect,
                          ]}
                        >
                          {isTeacherMode ? "STUDENT ANSWER" : "YOUR ANSWER"}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.answerBoxValue,
                          isCorrect
                            ? styles.ansCorrect
                            : isAnsEmpty
                            ? styles.ansMuted
                            : styles.ansIncorrect,
                        ]}
                      >
                        {resolvedStudent}
                      </Text>
                    </View>

                    {/* Correct Answer (shown if student was incorrect or skipped) */}
                    {!isCorrect && (
                      <View style={[styles.answerBox, styles.answerBoxCorrectKey]}>
                        <View style={styles.answerBoxHeader}>
                          <CheckCircle2 size={15} color={C.emerald600} />
                          <Text style={[styles.answerBoxLabel, styles.answerBoxLabelCorrect]}>
                            CORRECT ANSWER
                          </Text>
                        </View>
                        <Text style={[styles.answerBoxValue, styles.ansCorrect]}>
                          {resolvedCorrect}
                        </Text>
                      </View>
                    )}

                    {/* Explanation if present */}
                    {qItem.explanation ? (
                      <View style={styles.explanationBox}>
                        <View style={styles.explanationHeader}>
                          <Lightbulb size={14} color={C.indigo700} />
                          <Text style={styles.explanationLabel}>SOLUTION & EXPLANATION</Text>
                        </View>
                        <Text style={styles.explanationText}>{qItem.explanation}</Text>
                      </View>
                    ) : null}

                    {/* Specific Academic / Math Diagnostic Breakdown for Struggled Question */}
                    {!isCorrect && (() => {
                      const academicDiag = deriveAcademicProblemDiagnosis(
                        qItem,
                        qItem.studentAnswer,
                        isCorrect,
                        isAnsEmpty,
                        report?.subject || (report as any)?.examSubject || report?.examTitle
                      );
                      return (
                        <View style={styles.mathDiagCard}>
                          <View style={styles.mathDiagHeader}>
                            <BrainCircuit size={15} color={C.primary} />
                            <Text style={styles.mathDiagTitle}>DIAGNOSTIC ACADEMIC BREAKDOWN</Text>
                          </View>
                          
                          <View style={styles.mathProblemTypeBadge}>
                            <Text style={styles.mathProblemTypeBadgeText}>
                              📐 {academicDiag.problemType}
                            </Text>
                          </View>

                          <View style={styles.mathDiagMetaRow}>
                            <Text style={styles.mathDiagMetaText}>
                              <Text style={{ fontWeight: "700", color: C.slate800 }}>Chapter:</Text> {academicDiag.chapter}  •  <Text style={{ fontWeight: "700", color: C.slate800 }}>Topic:</Text> {academicDiag.topic}
                            </Text>
                          </View>

                          {academicDiag.formulaStruggledWith ? (
                            <View style={styles.mathFormulaBox}>
                              <Text style={styles.mathFormulaLabel}>GOVERNING FORMULA / CONCEPT STRUGGLED WITH:</Text>
                              <Text style={styles.mathFormulaText}>{academicDiag.formulaStruggledWith}</Text>
                            </View>
                          ) : null}

                          <View style={styles.mathRemedyBox}>
                            <Text style={styles.mathRemedyLabel}>TARGETED REMEDIAL STEP:</Text>
                            <Text style={styles.mathRemedyText}>{academicDiag.exactRemedy}</Text>
                          </View>
                        </View>
                      );
                    })()}
                  </View>

                  {/* Faculty Question Note (in Teacher View) */}
                  {isTeacherMode && !isCorrect && (
                    <View style={styles.qRemarkBox}>
                      <Text style={styles.qRemarkLabel}>FACULTY NOTE FOR Q{qIdx + 1}:</Text>
                      <TextInput
                        style={styles.qRemarkInput}
                        accessibilityLabel="Add specific remedial note for this question..." placeholder="Add specific remedial note for this question..."
                        placeholderTextColor={C.inkMuted}
                        value={questionRemarks[qKey] || ""}
                        onChangeText={(t) => {
                          setQuestionRemarks((prev) => ({ ...prev, [qKey]: t }));
                          setHasUnsavedChanges(true);
                        }}
                      />
                    </View>
                  )}

                  {/* Telemetry Metrics Footer */}
                  <View style={styles.qFooterGrid}>
                    <View style={styles.qMetricChip}>
                      <Text style={styles.qMetricChipLabel}>WEIGHT</Text>
                      <Text style={styles.qMetricChipVal}>{qWeight} Marks</Text>
                    </View>
                    <View style={styles.qMetricChip}>
                      <Text style={styles.qMetricChipLabel}>AWARDED</Text>
                      <Text
                        style={[
                          styles.qMetricChipVal,
                          isCorrect ? { color: C.emerald600 } : { color: C.red600 },
                        ]}
                      >
                        {awarded} Marks
                      </Text>
                    </View>
                    <View style={styles.qMetricChip}>
                      <Text style={styles.qMetricChipLabel}>TIME SPENT</Text>
                      <Text style={styles.qMetricChipVal}>{qItem.timeSpentSeconds || 0}s</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyQuestionsBox}>
            <Text style={styles.emptyQuestionsText}>
              No questions matching the selected filter ({questionFilter}).
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBtn} onPress={handleBackNavigation}>
          <ChevronLeft color={C.slate900} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isFacultyViewActive ? "Faculty Detailed Report" : "Academic Report Card"}
        </Text>
        <ReportPdfButton
          compact
          report={report}
          forecast={forecastSnap}
          profile={forecastProfile}
          record={forecastRecord}
          variant={isFacultyViewActive ? "teacher" : "student"}
        />
      </View>

      {/* SuperAdmin / Admin View Mode Switcher */}
      {isSuperAdminOrAdmin && (
        <View style={styles.presentationToggleRow}>
          <TouchableOpacity
            style={[
              styles.presentationTab,
              presentationMode === "student" && styles.presentationTabActive,
            ]}
            onPress={() => setPresentationMode("student")}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.presentationTabText,
                presentationMode === "student" && styles.presentationTabTextActive,
              ]}
            >
              Student View
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.presentationTab,
              presentationMode === "faculty" && styles.presentationTabActive,
            ]}
            onPress={() => setPresentationMode("faculty")}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.presentationTabText,
                presentationMode === "faculty" && styles.presentationTabTextActive,
              ]}
            >
              Teacher / Detailed View
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isDesktopWeb && { maxWidth: 1200, alignSelf: "center", width: "100%", paddingHorizontal: 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ======================================================== */}
        {/* VIEW 1: CLEAN ACADEMIC STUDENT REPORT CARD              */}
        {/* ======================================================== */}
        {!isFacultyViewActive ? (
          <View style={styles.studentReportCardContainer}>
            {/* 1. Exam Header & Hero Score */}
            <View style={styles.reportCardHero}>
              <Text style={styles.cardSubjectTag}>{subjectName}</Text>
              <Text style={styles.cardExamTitle}>{examTitleName}</Text>
              <Text style={styles.cardMetaSub}>
                {gradeDisplay} • {submittedDate}
              </Text>

              <View style={styles.heroScoreBox}>
                <Text style={styles.heroScoreText}>
                  {report.obtainedMarks} <Text style={styles.heroTotalText}>/ {report.totalMarks}</Text>
                </Text>
                <Text style={styles.heroPercentageText}>{percentage}%</Text>
              </View>

              <View
                style={[
                  styles.performancePill,
                  percentage >= 70
                    ? styles.pillGood
                    : percentage >= 50
                    ? styles.pillAverage
                    : styles.pillNeedsWork,
                ]}
              >
                <Text
                  style={[
                    styles.performancePillText,
                    percentage >= 70
                      ? styles.pillGoodText
                      : percentage >= 50
                      ? styles.pillAverageText
                      : styles.pillNeedsWorkText,
                  ]}
                >
                  {performanceLabel}
                </Text>
              </View>
            </View>

            {/* Board Preparation Forecast (student-facing) */}
            <BoardForecastCard
              variant="student"
              snapshot={forecastSnap}
              profile={forecastProfile}
              record={forecastRecord}
              loading={forecastLoading}
              isDesktopWeb={isDesktopWeb}
              width={forecastWidth}
            />

            {/* Evidence-Based Actionable AI Feedback */}
            <AiReviewPointers
              pointers={reportPointers}
              loading={pointersLoading}
              isDesktopWeb={isDesktopWeb}
            />

            {/* 2. Question Summary Table */}
            <View style={styles.cardSection}>
              <Text style={styles.cardSectionTitle}>QUESTION SUMMARY</Text>
              <View style={styles.summaryTable}>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Total Questions</Text>
                  <Text style={styles.tableValue}>{totalQuestions}</Text>
                </View>
                <View style={styles.tableDivider} />
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Attempted</Text>
                  <Text style={styles.tableValue}>{attemptedCount}</Text>
                </View>
                <View style={styles.tableDivider} />
                <View style={styles.tableRow}>
                  <View style={styles.labelWithDot}>
                    <View style={[styles.dot, { backgroundColor: C.emerald500 }]} />
                    <Text style={styles.tableLabel}>Correct</Text>
                  </View>
                  <Text style={[styles.tableValue, { color: C.emerald600, fontWeight: "800" }]}>
                    {correctCount}
                  </Text>
                </View>
                <View style={styles.tableDivider} />
                <View style={styles.tableRow}>
                  <View style={styles.labelWithDot}>
                    <View style={[styles.dot, { backgroundColor: C.red500 }]} />
                    <Text style={styles.tableLabel}>Wrong</Text>
                  </View>
                  <Text style={[styles.tableValue, { color: C.red600, fontWeight: "800" }]}>
                    {wrongCount}
                  </Text>
                </View>
                <View style={styles.tableDivider} />
                <View style={styles.tableRow}>
                  <View style={styles.labelWithDot}>
                    <View style={[styles.dot, { backgroundColor: C.inkMuted }]} />
                    <Text style={styles.tableLabel}>Unanswered</Text>
                  </View>
                  <Text style={[styles.tableValue, { color: C.slate500 }]}>
                    {unansweredCount}
                  </Text>
                </View>
              </View>
            </View>

            {/* 3. Time Analysis */}
            <View style={styles.cardSection}>
              <Text style={styles.cardSectionTitle}>TIME ANALYSIS</Text>
              <View style={styles.timeSummaryGrid}>
                <View style={styles.timeSummaryBox}>
                  <Clock size={16} color={C.indigo500} />
                  <Text style={styles.timeSummaryVal}>{totalTimeDisplay}</Text>
                  <Text style={styles.timeSummaryLbl}>Total Time</Text>
                </View>
                <View style={styles.timeSummaryBox}>
                  <Target size={16} color={C.indigo500} />
                  <Text style={styles.timeSummaryVal}>{avgTimeDisplay}</Text>
                  <Text style={styles.timeSummaryLbl}>Avg / Question</Text>
                </View>
              </View>
              {report.mostTimeSpentTopic ? (
                <View style={styles.mostTimeSpentCard}>
                  <Text style={styles.mostTimeSpentLabel}>Most Time Spent On</Text>
                  <Text style={styles.mostTimeSpentValue}>{report.mostTimeSpentTopic}</Text>
                </View>
              ) : null}
            </View>

            {/* 4. Your Weak Topics */}
            <View style={styles.cardSection}>
              <Text style={styles.cardSectionTitle}>YOUR WEAK TOPICS</Text>
              {weakTopicsData.length > 0 ? (
                <View style={styles.weakTopicsList}>
                  {weakTopicsData.map((wt, idx) => (
                    <View key={idx} style={styles.weakTopicItem}>
                      <View style={styles.weakTopicHeaderRow}>
                        <Text style={styles.weakTopicName}>• {wt.topic}</Text>
                        <Text style={styles.weakTopicAccBadge}>{wt.accuracy}% Accuracy</Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.masteryCard}>
                  <CheckCircle2 size={20} color={C.emerald500} />
                  <Text style={styles.masteryText}>
                    Great job! No weak topics identified on this test.
                  </Text>
                </View>
              )}
            </View>

            {/* 4.5. Specific Math Problem Types & Formulas Struggled With */}
            {wrongCount + unansweredCount > 0 && (
              <View style={styles.cardSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.cardSectionTitle}>PROBLEM TYPES & FORMULAS STRUGGLED WITH</Text>
                  <View style={styles.aiPillBadge}>
                    <BrainCircuit size={13} color={C.primary} />
                    <Text style={styles.aiPillBadgeText}>AI Diagnostic</Text>
                  </View>
                </View>

                <View style={styles.struggledList}>
                  {(() => {
                    const allQs = report?.detailedAnalysis || [];
                    const missed = allQs.filter((q) => !q.isCorrect);
                    return missed.slice(0, 6).map((q, idx) => {
                      const origIdx = allQs.findIndex((item) => item === q);
                      const isUnans = !q.studentAnswer || String(q.studentAnswer).trim() === "";
                      const diag = deriveAcademicProblemDiagnosis(
                        q,
                        q.studentAnswer,
                        false,
                        isUnans,
                        report?.subject || (report as any)?.examSubject || report?.examTitle
                      );
                      return (
                        <View key={idx} style={styles.struggledCardItem}>
                          <View style={styles.struggledItemHeader}>
                            <View style={styles.struggledQNumPill}>
                              <Text style={styles.struggledQNumPillText}>Q{origIdx >= 0 ? origIdx + 1 : idx + 1}</Text>
                            </View>
                            <Text style={styles.struggledProblemTypeTitle}>{diag.problemType}</Text>
                          </View>

                          <Text style={styles.struggledChapterTopic}>
                            Chapter: <Text style={{ color: C.slate800, fontWeight: "700" }}>{diag.chapter}</Text> • Topic: <Text style={{ color: C.slate800, fontWeight: "700" }}>{diag.topic}</Text>
                          </Text>

                          {diag.formulaStruggledWith ? (
                            <View style={styles.struggledFormulaBox}>
                              <Text style={styles.struggledFormulaLabel}>Governing Formula:</Text>
                              <Text style={styles.struggledFormulaText}>{diag.formulaStruggledWith}</Text>
                            </View>
                          ) : null}

                          <Text style={styles.struggledRemedyText}>💡 {diag.exactRemedy}</Text>
                        </View>
                      );
                    });
                  })()}
                </View>
              </View>
            )}

            {/* 5. Improve Your Weak Topics (Suggested Resources) */}
            <View style={styles.cardSection}>
              <Text style={styles.cardSectionTitle}>IMPROVE YOUR WEAK TOPICS</Text>
              {weakTopicsData.length > 0 ? (
                weakTopicsData.map((wt, wtIdx) => (
                  <View key={wtIdx} style={styles.resourceTopicGroup}>
                    <View style={styles.resourceTopicHeaderRow}>
                      <Text style={styles.resourceTopicTitle}>{wt.topic}</Text>
                      <Text style={styles.resourceTopicAcc}>{wt.accuracy}% Accuracy</Text>
                    </View>
                    {wt.recommendedResources && wt.recommendedResources.length > 0 ? (
                      <View style={styles.resourcesStack}>
                        {wt.recommendedResources.map((res, rIdx) => {
                          const resType = (res.type || "pdf").toLowerCase();
                          const isVideo =
                            resType.includes("video") ||
                            (res.url && (res.url.includes("youtube") || res.url.includes("youtu.be")));
                          return (
                            <TouchableOpacity
                              key={rIdx}
                              style={styles.cleanResourceCard}
                              onPress={() => handleOpenResource(res)}
                              activeOpacity={0.85}
                            >
                              <View style={styles.cleanResourceIconBox}>
                                {isVideo ? (
                                  <Video size={16} color={C.primary} />
                                ) : (
                                  <FileText size={16} color={C.primary} />
                                )}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.cleanResourceTitle} numberOfLines={1}>
                                  {res.title}
                                </Text>
                                <Text style={styles.cleanResourceType}>
                                  {resType.toUpperCase()}
                                </Text>
                              </View>
                              <PlayCircle size={18} color={C.primary} />
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    ) : (
                      <View style={styles.cleanNoResourceBox}>
                        <HelpCircle size={16} color={C.inkMuted} />
                        <Text style={styles.cleanNoResourceText}>
                          No automated resources mapped yet for this topic.
                        </Text>
                      </View>
                    )}

                    {/* Ask Teacher for Resource Notification Button */}
                    <TouchableOpacity
                      style={[
                        styles.askTeacherBtn,
                        requestedTopics.has(wt.topic) && styles.askTeacherBtnDone,
                      ]}
                      onPress={() => handleAskTeacher(wt.topic)}
                      disabled={requestedTopics.has(wt.topic) || requestingTopic === wt.topic}
                      activeOpacity={0.8}
                    >
                      {requestingTopic === wt.topic ? (
                        <ActivityIndicator size="small" color={C.primary} />
                      ) : requestedTopics.has(wt.topic) ? (
                        <CheckCircle2 size={15} color={C.emerald600} />
                      ) : (
                        <Send size={14} color={C.primary} />
                      )}
                      <Text
                        style={[
                          styles.askTeacherBtnText,
                          requestedTopics.has(wt.topic) && styles.askTeacherBtnTextDone,
                        ]}
                      >
                        {requestedTopics.has(wt.topic)
                          ? "✓ Request Sent to Faculty"
                          : `Ask Faculty for "${wt.topic}" Resources`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              ) : (
                <Text style={styles.allSetText}>You're all set! Review completed topics in your library.</Text>
              )}
            </View>

            {/* 6. Question-by-Question Detailed Review (Student View) */}
            {renderQuestionAnalysisSection(false)}
          </View>
        ) : (
          /* ======================================================== */
          /* VIEW 2: TEACHER / FACULTY DETAILED DIAGNOSTIC REPORT     */
          /* ======================================================== */
          <View style={styles.facultyReportContainer}>
            {/* Student Information Banner */}
            <View style={styles.studentInfoCard}>
              <View style={styles.studentInfoHeaderRow}>
                <View style={styles.studentAvatar}>
                  <Text style={styles.studentAvatarText}>
                    {(report.studentName || "S").charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.studentInfoName}>{report.studentName || "Student"}</Text>
                  <Text style={styles.studentInfoSub}>
                    {report.studentEmail || "Enrolled Student"}
                  </Text>
                </View>
                <View style={styles.attemptPill}>
                  <Text style={styles.attemptPillText}>Attempt #{report.attemptNumber || 1}</Text>
                </View>
              </View>

              <View style={styles.studentMetaRow}>
                <View style={styles.studentMetaItem}>
                  <Text style={styles.studentMetaLabel}>Class / Grade</Text>
                  <Text style={styles.studentMetaVal}>{gradeDisplay}</Text>
                </View>
                <View style={styles.studentMetaItem}>
                  <Text style={styles.studentMetaLabel}>Section</Text>
                  <Text style={styles.studentMetaVal}>{report.section || "A"}</Text>
                </View>
                <View style={styles.studentMetaItem}>
                  <Text style={styles.studentMetaLabel}>Subject</Text>
                  <Text style={styles.studentMetaVal}>{report.subject || "General"}</Text>
                </View>
              </View>
            </View>

            {/* Performance Overview Grid */}
            <Text style={styles.sectionTitle}>Performance Overview</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Target color={C.indigo400} size={20} />
                <Text style={styles.statVal}>
                  {report.obtainedMarks} / {report.totalMarks}
                </Text>
                <Text style={styles.statLbl}>Marks Obtained</Text>
              </View>

              <View style={styles.statCard}>
                <Award color={C.primary} size={20} />
                <Text style={styles.statVal}>{percentage}%</Text>
                <Text style={styles.statLbl}>Percentage</Text>
              </View>

              <View style={styles.statCard}>
                <CheckCircle2 color={C.emerald500} size={20} />
                <Text style={styles.statVal}>{report.accuracy}%</Text>
                <Text style={styles.statLbl}>Accuracy</Text>
              </View>

              <View style={styles.statCard}>
                <Clock color={C.amber500} size={20} />
                <Text style={styles.statVal}>{totalTimeDisplay}</Text>
                <Text style={styles.statLbl}>Total Time</Text>
              </View>
            </View>

            {/* Question Telemetry Counts */}
            <View style={styles.countsRow}>
              <View style={styles.countBadge}>
                <Text style={styles.countNumber}>{totalQuestions}</Text>
                <Text style={styles.countLabel}>Total</Text>
              </View>
              <View style={[styles.countBadge, { backgroundColor: C.emerald50 }]}>
                <Text style={[styles.countNumber, { color: C.emerald600 }]}>{correctCount}</Text>
                <Text style={styles.countLabel}>Correct</Text>
              </View>
              <View style={[styles.countBadge, { backgroundColor: C.red50 }]}>
                <Text style={[styles.countNumber, { color: C.red600 }]}>{wrongCount}</Text>
                <Text style={styles.countLabel}>Wrong</Text>
              </View>
              <View style={[styles.countBadge, { backgroundColor: C.slate100 }]}>
                <Text style={[styles.countNumber, { color: C.slate500 }]}>{unansweredCount}</Text>
                <Text style={styles.countLabel}>Unanswered</Text>
              </View>
            </View>

            {/* Board Preparation Forecast (faculty diagnostics) */}
            <BoardForecastCard
              variant="teacher"
              snapshot={forecastSnap}
              profile={forecastProfile}
              record={forecastRecord}
              loading={forecastLoading}
              isDesktopWeb={isDesktopWeb}
              width={forecastWidth}
            />

            {/* Evidence-Based Actionable AI Feedback */}
            <AiReviewPointers
              pointers={reportPointers}
              loading={pointersLoading}
              isDesktopWeb={isDesktopWeb}
            />

            {/* 1. Overall Teacher Remarks & Observations */}
            <Text style={styles.sectionTitle}>Teacher Remarks & Academic Observations</Text>
            <View style={styles.remarksCard}>
              <View style={styles.remarksHeaderRow}>
                <MessageSquare size={16} color={C.primary} />
                <Text style={styles.remarksHeaderTitle}>Faculty Assessment Feedback</Text>
              </View>
              <TextInput
                style={styles.remarksTextInput}
                accessibilityLabel="Write professional observations and specific improvement goals for the student..." placeholder="Write professional observations and specific improvement goals for the student..."
                placeholderTextColor={C.inkMuted}
                multiline
                numberOfLines={4}
                value={overallRemark}
                onChangeText={(text) => {
                  setOverallRemark(text);
                  setHasUnsavedChanges(true);
                }}
              />
            </View>

            {/* 3. Topic-Specific Teacher Remarks */}
            {weakTopicsData.length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.sectionTitle}>Topic-Specific Remedial Notes</Text>
                {weakTopicsData.map((wt, idx) => (
                  <View key={idx} style={styles.topicRemarkCard}>
                    <View style={styles.topicRemarkHeader}>
                      <Text style={styles.topicRemarkTitle}>• {wt.topic}</Text>
                      <Text style={styles.topicRemarkAcc}>{wt.accuracy}% Accuracy</Text>
                    </View>
                    <TextInput
                      style={styles.topicRemarkInput}
                      accessibilityLabel={`Add specific advice for ${wt.topic} (e.g. Solve 5 practice problems)...`} placeholder={`Add specific advice for ${wt.topic} (e.g. Solve 5 practice problems)...`}
                      placeholderTextColor={C.inkMuted}
                      value={topicRemarks[wt.topic] || ""}
                      onChangeText={(t) => {
                        setTopicRemarks((prev) => ({ ...prev, [wt.topic]: t }));
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </View>
                ))}
              </View>
            )}

            {/* Save Status Banner */}
            {saveMessage && (
              <View
                style={[
                  styles.saveBanner,
                  saveMessage.type === "success" ? styles.saveSuccessBanner : styles.saveErrorBanner,
                ]}
              >
                {saveMessage.type === "success" ? (
                  <Check size={16} color={C.emerald600} />
                ) : (
                  <AlertTriangle size={16} color={C.red600} />
                )}
                <Text
                  style={[
                    styles.saveBannerText,
                    saveMessage.type === "success" ? styles.saveSuccessText : styles.saveErrorText,
                  ]}
                >
                  {saveMessage.text}
                </Text>
              </View>
            )}

            {/* Save Changes Action Bar */}
            <View style={styles.saveActionContainer}>
              <TouchableOpacity
                style={[styles.saveReviewBtn, isSaving && { opacity: 0.7 }]}
                onPress={handleSaveTeacherReview}
                disabled={isSaving}
                activeOpacity={0.85}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color={C.white} />
                ) : (
                  <Save size={18} color={C.white} />
                )}
                <Text style={styles.saveReviewBtnText}>
                  {isSaving ? "Saving to Firebase..." : "Save Review & Remarks"}
                </Text>
              </TouchableOpacity>
              {lastSavedTime && (
                <Text style={styles.lastSavedSub}>Last saved: {lastSavedTime}</Text>
              )}
            </View>

            {/* Complete Itemized Question Analysis (Shown AFTER AI and Teacher Remarks) */}
            {renderQuestionAnalysisSection(true)}
          </View>
        )}

        {/* Action Button */}
        <TouchableOpacity
          style={styles.homeBtn}
          onPress={() => router.replace("/(tabs)")}
          activeOpacity={0.8}
        >
          <Home color={C.white} size={18} />
          <Text style={styles.homeBtnText}>Return to Dashboard</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Resource Viewer Modal for In-App Preview */}
      <ResourceViewerModal
        visible={viewerVisible}
        onClose={() => setViewerVisible(false)}
        resource={selectedResource}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: C.canvas,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    gap: 12,
  },
  loadingText: {
    color: C.slate600,
    fontSize: 14,
    fontWeight: "500",
  },
  emptyText: {
    color: C.slate500,
    fontSize: 14,
    marginBottom: 16,
    textAlign: "center",
  },
  backHomeBtn: {
    backgroundColor: C.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backHomeText: {
    color: C.white,
    fontWeight: "700",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 14,
    backgroundColor: C.white,
    borderBottomWidth: 1,
    borderBottomColor: C.slate200,
  },
  headerBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: C.slate900,
  },
  presentationToggleRow: {
    flexDirection: "row",
    backgroundColor: C.slate100,
    padding: 4,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
  },
  presentationTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 8,
  },
  presentationTabActive: {
    backgroundColor: C.white,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  presentationTabText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.slate500,
  },
  presentationTabTextActive: {
    fontWeight: "800",
    color: C.primary,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },

  // ==========================================
  // STUDENT REPORT CARD STYLES
  // ==========================================
  studentReportCardContainer: {
    gap: 16,
  },
  reportCardHero: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.slate200,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  cardSubjectTag: {
    fontSize: 12,
    fontWeight: "800",
    color: C.primary,
    letterSpacing: 1,
    marginBottom: 4,
  },
  cardExamTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: C.slate900,
    textAlign: "center",
  },
  cardMetaSub: {
    fontSize: 13,
    color: C.slate500,
    marginTop: 4,
    marginBottom: 16,
  },
  heroScoreBox: {
    alignItems: "center",
    marginBottom: 14,
  },
  heroScoreText: {
    fontSize: 36,
    fontWeight: "900",
    color: C.slate900,
  },
  heroTotalText: {
    fontSize: 20,
    fontWeight: "700",
    color: C.inkMuted,
  },
  heroPercentageText: {
    fontSize: 18,
    fontWeight: "800",
    color: C.primary,
    marginTop: 2,
  },
  performancePill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  performancePillText: {
    fontWeight: "800",
    fontSize: 13,
  },
  pillGood: {
    backgroundColor: C.emerald50,
  },
  pillGoodText: {
    color: C.emerald600,
  },
  pillAverage: {
    backgroundColor: C.amber100,
  },
  pillAverageText: {
    color: C.amber600,
  },
  pillNeedsWork: {
    backgroundColor: C.red50,
  },
  pillNeedsWorkText: {
    color: C.red600,
  },

  cardSection: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  cardSectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: C.slate500,
    letterSpacing: 0.8,
    marginBottom: 14,
  },
  summaryTable: {
    gap: 10,
  },
  tableRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  labelWithDot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tableLabel: {
    fontSize: 14,
    color: C.slate600,
    fontWeight: "500",
  },
  tableValue: {
    fontSize: 15,
    fontWeight: "700",
    color: C.slate900,
  },
  tableDivider: {
    height: 1,
    backgroundColor: C.slate100,
  },

  timeSummaryGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 10,
  },
  timeSummaryBox: {
    flex: 1,
    backgroundColor: C.canvas,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.slate200,
  },
  timeSummaryVal: {
    fontSize: 16,
    fontWeight: "800",
    color: C.slate900,
    marginTop: 6,
    marginBottom: 2,
  },
  timeSummaryLbl: {
    fontSize: 11,
    color: C.slate500,
    fontWeight: "600",
  },
  mostTimeSpentCard: {
    backgroundColor: C.indigo50,
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: C.indigo200,
  },
  mostTimeSpentLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: C.primary,
    textTransform: "uppercase",
  },
  mostTimeSpentValue: {
    fontSize: 13,
    fontWeight: "700",
    color: C.indigo950,
    marginTop: 2,
  },

  weakTopicsList: {
    gap: 8,
  },
  weakTopicItem: {
    backgroundColor: C.amber50,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: C.amber200,
  },
  weakTopicHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  weakTopicName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#92400E",
    flex: 1,
  },
  weakTopicAccBadge: {
    fontSize: 12,
    fontWeight: "800",
    color: C.amber600,
  },
  masteryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.emerald50,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.emerald200,
  },
  masteryText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.emerald800,
    flex: 1,
  },

  resourceTopicGroup: {
    marginBottom: 14,
  },
  resourceTopicTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: C.slate900,
    marginBottom: 8,
  },
  resourcesStack: {
    gap: 8,
  },
  cleanResourceCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.canvas,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: C.slate200,
    gap: 12,
  },
  cleanResourceIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: C.indigo50,
    justifyContent: "center",
    alignItems: "center",
  },
  cleanResourceTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: C.slate800,
  },
  cleanResourceType: {
    fontSize: 10,
    fontWeight: "800",
    color: C.indigo500,
    marginTop: 2,
  },
  cleanNoResourceBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.canvas,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  cleanNoResourceText: {
    fontSize: 12,
    color: C.slate500,
    fontWeight: "500",
    flex: 1,
  },
  allSetText: {
    fontSize: 13,
    color: C.slate500,
    textAlign: "center",
    paddingVertical: 8,
  },

  // ==========================================
  // FACULTY DETAILED REPORT STYLES
  // ==========================================
  facultyReportContainer: {
    gap: 16,
  },
  studentInfoCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: C.slate200,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  studentInfoHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  studentAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.indigo50,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.indigo200,
  },
  studentAvatarText: {
    fontSize: 18,
    fontWeight: "800",
    color: C.primary,
  },
  studentInfoName: {
    fontSize: 15,
    fontWeight: "800",
    color: C.slate900,
  },
  studentInfoSub: {
    fontSize: 12,
    color: C.slate500,
    marginTop: 2,
  },
  attemptPill: {
    backgroundColor: C.slate100,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  attemptPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.slate600,
  },
  studentMetaRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: C.slate100,
    paddingTop: 10,
    justifyContent: "space-between",
  },
  studentMetaItem: {
    flex: 1,
  },
  studentMetaLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: C.inkMuted,
    textTransform: "uppercase",
  },
  studentMetaVal: {
    fontSize: 13,
    fontWeight: "700",
    color: C.slate800,
    marginTop: 2,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: C.slate900,
    marginBottom: 8,
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 4,
  },
  sectionTitleWithoutMargin: {
    fontSize: 16,
    fontWeight: "800",
    color: C.slate900,
  },
  editToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.indigo50,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  editToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.primary,
  },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    width: "48%",
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: C.slate200,
    alignItems: "center",
  },
  statVal: {
    fontSize: 18,
    fontWeight: "800",
    color: C.slate900,
    marginTop: 8,
  },
  statLbl: {
    fontSize: 11,
    color: C.slate500,
    fontWeight: "600",
    marginTop: 2,
  },

  countsRow: {
    flexDirection: "row",
    gap: 8,
  },
  countBadge: {
    flex: 1,
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.slate200,
  },
  countNumber: {
    fontSize: 18,
    fontWeight: "800",
    color: C.slate900,
  },
  countLabel: {
    fontSize: 11,
    color: C.slate500,
    fontWeight: "600",
    marginTop: 2,
  },

  aiDiagnosticCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  aiHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  aiDiagnosticTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: C.slate900,
  },
  editedBadge: {
    backgroundColor: C.indigo50,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: "auto",
  },
  editedBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: C.primary,
  },
  editableAiContainer: {
    gap: 12,
  },
  inputFieldLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: C.slate500,
    letterSpacing: 0.5,
  },
  fieldInput: {
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: C.slate900,
    fontWeight: "500",
  },
  multilineInput: {
    minHeight: 60,
    textAlignVertical: "top",
  },

  aiTagSection: {
    marginTop: 4,
  },
  aiTagLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: C.slate500,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  aiPointersList: {
    gap: 8,
    marginTop: 2,
  },
  aiPointerItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: C.canvas,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  aiPointerText: {
    fontSize: 13,
    color: C.slate800,
    fontWeight: "600",
    flex: 1,
    lineHeight: 19,
  },
  aiTagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  strongTag: {
    backgroundColor: C.emerald50,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.emerald200,
  },
  strongTagText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.emerald800,
  },
  weakTag: {
    backgroundColor: C.red50,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.red200,
  },
  weakTagText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.red800,
  },
  aiRecommendationBox: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: C.amber50,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.amber200,
    marginTop: 4,
  },
  aiRecommendationText: {
    fontSize: 12,
    color: "#92400E",
    flex: 1,
    lineHeight: 18,
  },

  remarksCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: C.slate200,
    marginBottom: 8,
  },
  remarksHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  remarksHeaderTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: C.slate900,
  },
  remarksTextInput: {
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: C.slate900,
    minHeight: 85,
    textAlignVertical: "top",
    lineHeight: 18,
  },

  topicRemarkCard: {
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: C.slate200,
    marginBottom: 8,
  },
  topicRemarkHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  topicRemarkTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: C.slate900,
  },
  topicRemarkAcc: {
    fontSize: 11,
    fontWeight: "800",
    color: C.amber600,
  },
  topicRemarkInput: {
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: C.slate900,
  },

  saveBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  saveSuccessBanner: {
    backgroundColor: C.emerald50,
    borderWidth: 1,
    borderColor: C.emerald200,
  },
  saveErrorBanner: {
    backgroundColor: C.red50,
    borderWidth: 1,
    borderColor: C.red200,
  },
  saveBannerText: {
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  saveSuccessText: {
    color: C.emerald800,
  },
  saveErrorText: {
    color: C.red800,
  },

  saveActionContainer: {
    alignItems: "center",
    marginVertical: 12,
    gap: 6,
  },
  saveReviewBtn: {
    backgroundColor: C.emerald600,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    shadowColor: C.emerald600,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  saveReviewBtnText: {
    color: C.white,
    fontSize: 15,
    fontWeight: "800",
  },
  lastSavedSub: {
    fontSize: 11,
    color: C.inkMuted,
    fontWeight: "500",
  },

  resourceTopicHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  resourceTopicAcc: {
    fontSize: 11,
    fontWeight: "800",
    color: C.amber600,
    backgroundColor: C.amber100,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },

  askTeacherBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.indigo50,
    borderWidth: 1,
    borderColor: C.indigo200,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginTop: 10,
  },
  askTeacherBtnDone: {
    backgroundColor: C.emerald50,
    borderColor: C.emerald200,
  },
  askTeacherBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.primary,
  },
  askTeacherBtnTextDone: {
    color: C.emerald600,
  },

  aiGapsList: {
    gap: 8,
    marginTop: 2,
  },
  aiGapItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: C.red50,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.red200,
  },
  aiGapText: {
    fontSize: 12,
    color: C.red800,
    fontWeight: "600",
    flex: 1,
    lineHeight: 18,
  },

  questionCountSub: {
    fontSize: 11,
    fontWeight: "700",
    color: C.slate500,
  },

  filterTabsRow: {
    flexDirection: "row",
    gap: 6,
    marginVertical: 10,
    flexWrap: "wrap",
  },
  filterTab: {
    backgroundColor: C.slate100,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  filterTabActive: {
    backgroundColor: C.slate900,
    borderColor: C.slate900,
  },
  filterTabActiveCorrect: {
    backgroundColor: C.emerald600,
    borderColor: C.emerald600,
  },
  filterTabActiveIncorrect: {
    backgroundColor: C.red600,
    borderColor: C.red600,
  },
  filterTabActiveUnanswered: {
    backgroundColor: C.slate600,
    borderColor: C.slate600,
  },
  filterTabText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.slate600,
  },
  filterTabTextActive: {
    color: C.white,
  },
  filterTabTextActiveCorrect: {
    color: C.white,
  },
  filterTabTextActiveIncorrect: {
    color: C.white,
  },
  filterTabTextActiveUnanswered: {
    color: C.white,
  },

  questionStack: {
    gap: 14,
  },
  responsiveQCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: C.slate200,
    gap: 12,
    shadowColor: C.slate900,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  qCardCorrect: {
    borderLeftWidth: 5,
    borderLeftColor: C.emerald500,
  },
  qCardIncorrect: {
    borderLeftWidth: 5,
    borderLeftColor: C.red500,
  },
  qCardUnattempted: {
    borderLeftWidth: 5,
    borderLeftColor: C.inkMuted,
  },
  qCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  qNumberBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    flexWrap: "wrap",
  },
  qNumberText: {
    fontSize: 14,
    fontWeight: "800",
    color: C.slate900,
  },
  topicMiniTag: {
    backgroundColor: C.indigo50,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.indigo200,
  },
  topicMiniTagText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.primary,
  },
  qResultPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pillCorrect: {
    backgroundColor: C.emerald50,
    borderWidth: 1,
    borderColor: C.emerald200,
  },
  pillIncorrect: {
    backgroundColor: C.red50,
    borderWidth: 1,
    borderColor: C.red200,
  },
  pillUnattempted: {
    backgroundColor: C.slate100,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  qResultText: {
    fontSize: 11,
    fontWeight: "800",
  },
  pillTextCorrect: {
    color: C.emerald600,
  },
  pillTextIncorrect: {
    color: C.red600,
  },
  pillTextUnattempted: {
    color: C.slate500,
  },

  questionPromptText: {
    fontSize: 13,
    color: C.slate900,
    lineHeight: 20,
    fontWeight: "600",
  },

  answersContainer: {
    gap: 10,
  },
  answerBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  answerBoxCorrect: {
    backgroundColor: C.green50,
    borderColor: C.green200,
  },
  answerBoxIncorrect: {
    backgroundColor: C.red50,
    borderColor: C.red200,
  },
  answerBoxUnanswered: {
    backgroundColor: C.canvas,
    borderColor: C.slate200,
  },
  answerBoxCorrectKey: {
    backgroundColor: C.emerald50,
    borderColor: "#6EE7B7",
  },
  answerBoxHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  answerBoxLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  answerBoxLabelCorrect: {
    color: C.emerald800,
  },
  answerBoxLabelIncorrect: {
    color: C.red800,
  },
  answerBoxLabelUnanswered: {
    color: C.slate500,
  },
  answerBoxValue: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  ansCorrect: {
    color: C.emerald800,
  },
  ansIncorrect: {
    color: C.red800,
  },
  ansMuted: {
    color: C.slate500,
    fontStyle: "italic",
  },

  explanationBox: {
    backgroundColor: C.indigo50,
    borderWidth: 1,
    borderColor: C.indigo200,
    borderRadius: 10,
    padding: 12,
    gap: 4,
    marginTop: 2,
  },
  explanationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  explanationLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: C.indigo700,
    letterSpacing: 0.5,
  },
  explanationText: {
    fontSize: 12,
    color: "#312E81",
    lineHeight: 18,
    fontWeight: "500",
  },

  qRemarkBox: {
    backgroundColor: C.amber50,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: C.amber200,
    gap: 6,
  },
  qRemarkLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#92400E",
    letterSpacing: 0.5,
  },
  qRemarkInput: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.amber200,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: C.slate900,
  },

  qFooterGrid: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  qMetricChip: {
    flex: 1,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  qMetricChipLabel: {
    fontSize: 9,
    fontWeight: "700",
    color: C.slate500,
    letterSpacing: 0.5,
  },
  qMetricChipVal: {
    fontSize: 12,
    fontWeight: "800",
    color: C.slate900,
    marginTop: 2,
  },

  emptyQuestionsBox: {
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: C.slate200,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyQuestionsText: {
    fontSize: 13,
    color: C.slate500,
    fontWeight: "500",
    textAlign: "center",
  },

  homeBtn: {
    backgroundColor: C.primary,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
  },
  homeBtnText: {
    color: C.white,
    fontSize: 15,
    fontWeight: "700",
  },

  // Math Diagnostic Question Breakdown Styles
  mathDiagCard: {
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    gap: 8,
  },
  mathDiagHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  mathDiagTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: C.primary,
    letterSpacing: 0.5,
  },
  mathProblemTypeBadge: {
    backgroundColor: C.indigo50,
    borderWidth: 1,
    borderColor: C.indigo200,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  mathProblemTypeBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.indigo800,
  },
  mathDiagMetaRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  mathDiagMetaText: {
    fontSize: 12,
    color: C.slate600,
    lineHeight: 18,
  },
  mathFormulaBox: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.slate300,
    borderRadius: 8,
    padding: 10,
    gap: 4,
  },
  mathFormulaLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: C.slate900,
    letterSpacing: 0.5,
  },
  mathFormulaText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.indigo700,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  mathRemedyBox: {
    backgroundColor: C.green50,
    borderWidth: 1,
    borderColor: C.green200,
    borderRadius: 8,
    padding: 8,
    gap: 3,
  },
  mathRemedyLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#166534",
    letterSpacing: 0.5,
  },
  mathRemedyText: {
    fontSize: 12,
    color: "#14532D",
    lineHeight: 18,
    fontWeight: "500",
  },

  // Overview Struggled Section Styles
  aiPillBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.indigo50,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.indigo200,
  },
  aiPillBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: C.primary,
  },
  struggledList: {
    gap: 10,
  },
  struggledCardItem: {
    backgroundColor: C.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.slate200,
    padding: 12,
    gap: 6,
  },
  struggledItemHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  struggledQNumPill: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  struggledQNumPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: C.red600,
  },
  struggledProblemTypeTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: C.slate900,
    flex: 1,
  },
  struggledChapterTopic: {
    fontSize: 12,
    color: C.slate500,
  },
  struggledFormulaBox: {
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 8,
    padding: 8,
  },
  struggledFormulaLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: C.slate500,
    marginBottom: 2,
  },
  struggledFormulaText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.indigo700,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  struggledRemedyText: {
    fontSize: 12,
    color: "#166534",
    lineHeight: 18,
    fontWeight: "500",
    backgroundColor: C.green50,
    padding: 8,
    borderRadius: 6,
  },
});
