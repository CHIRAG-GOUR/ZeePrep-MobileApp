"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, getDocument, setDocument, COLLECTIONS, where, inMySchool } from "@/lib/firestore";
import { updateDoc, doc } from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useAuthStore } from "@/stores/auth-store";
import { resetPassword } from "@/lib/auth";
import type { User, ExamAttempt, Report, Question, StudyResource } from "@/types";
import {
  User as UserIcon, Mail, Shield, GraduationCap, Building2, BookOpen, Layers, Check,
  Award, Clock, Target, BarChart2, Calendar, FileText, CheckCircle2, XCircle, AlertCircle,
  Upload, Camera, RefreshCw, KeyRound, Edit3, Trash2, ChevronRight, Lock, Activity, Sparkles, Loader2
} from "lucide-react";

interface UserProfileViewProps {
  user: User;
  onUpdate?: () => void;
  isSuperAdminViewer?: boolean;
  onCloseModal?: () => void;
}

const AVATARS = [
  { url: "/avatars/avatar-1.png", label: "Smart Glasses" },
  { url: "/avatars/avatar-2.png", label: "Cool Sunglasses" },
  { url: "/avatars/avatar-3.png", label: "Academic Scholar" },
  { url: "/avatars/avatar-4.png", label: "Creative Tech" },
  { url: "/avatars/avatar-5.png", label: "Student Leader" },
];

export function UserProfileView({ user: targetUser, onUpdate, isSuperAdminViewer = false, onCloseModal }: UserProfileViewProps) {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const isSuperAdmin = currentUser?.role === "superadmin";
  const canEdit = isSuperAdmin || currentUser?.uid === targetUser.uid;

  const [activeTab, setActiveTab] = useState<string>("overview");
  const [selectedAvatar, setSelectedAvatar] = useState<string>(targetUser.avatarUrl || AVATARS[0].url);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  // Super Admin Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState(targetUser.name || "");
  const [editPhone, setEditPhone] = useState(targetUser.phone || "");
  const [editBoard, setEditBoard] = useState(targetUser.board || "CBSE");
  const [editGrade, setEditGrade] = useState(targetUser.grade || "6");
  const [editSection, setEditSection] = useState(targetUser.section || "A");
  const [editStream, setEditStream] = useState(targetUser.stream || "");
  const [editSubject, setEditSubject] = useState(targetUser.subject || "");
  const [editStatus, setEditStatus] = useState<any>(targetUser.status || "active");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Selected Report Modal State
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Query Student Reports
  const { data: reports = [] } = useQuery<Report[]>({
    queryKey: ["user-reports", targetUser.uid],
    queryFn: async () => queryDocuments<Report>(COLLECTIONS.REPORTS, [where("studentId", "==", targetUser.uid)]),
    enabled: targetUser.role === "student",
  });

  // Query Student Exam Attempts
  const { data: attempts = [] } = useQuery<ExamAttempt[]>({
    queryKey: ["user-attempts", targetUser.uid],
    queryFn: async () => queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, [where("studentId", "==", targetUser.uid)]),
    enabled: targetUser.role === "student",
  });

  // Query Teacher Uploaded Questions
  const { data: teacherQuestions = [] } = useQuery<Question[]>({
    queryKey: ["teacher-questions", targetUser.uid],
    queryFn: async () => queryDocuments<Question>(COLLECTIONS.QUESTIONS, [where("createdBy", "==", targetUser.uid)]),
    enabled: targetUser.role === "teacher" && ["teacher", "admin", "superadmin"].includes(currentUser?.role ?? ""),
  });

  // Query Teacher Uploaded Resources
  const { data: teacherResources = [] } = useQuery<StudyResource[]>({
    queryKey: ["teacher-resources", targetUser.uid],
    queryFn: async () => queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, [where("uploadedBy", "==", targetUser.uid), ...inMySchool()]),
    enabled: targetUser.role === "teacher",
  });

  // Calculate Student Overview Metrics
  const studentMetrics = useMemo(() => {
    if (targetUser.role !== "student") return null;
    const totalAttempted = reports.length;
    if (totalAttempted === 0) {
      return {
        totalAttempted: 0,
        avgScore: 0,
        avgAccuracy: 0,
        bestScore: 0,
        readiness: "Not Assessed",
        totalStudyTime: 0,
        currentRank: "N/A",
        strongestSubject: "N/A",
        weakestSubject: "N/A",
        recentExam: null,
      };
    }

    const avgScore = Math.round(reports.reduce((acc, r) => acc + (r.percentage || 0), 0) / totalAttempted);
    const avgAccuracy = Math.round(reports.reduce((acc, r) => acc + (r.accuracy || 0), 0) / totalAttempted);
    const bestScore = Math.max(...reports.map((r) => r.percentage || 0));
    const recentExam = reports[0];

    return {
      totalAttempted,
      avgScore,
      avgAccuracy,
      bestScore,
      readiness: avgScore >= 75 ? "High Readiness" : avgScore >= 50 ? "Moderate Readiness" : "Needs Improvement",
      totalStudyTime: reports.reduce((acc, r) => acc + (r.timeSpentSeconds || 0), 0),
      currentRank: "#12",
      strongestSubject: recentExam?.subject || "Physics",
      weakestSubject: "Chemistry",
      recentExam,
    };
  }, [reports, targetUser.role]);

  // Profile Image Upload Handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !targetUser.uid) return;

    setIsUploadingImage(true);
    try {
      const storageRef = ref(storage, `avatars/${targetUser.uid}_${Date.now()}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      await updateDoc(doc(db, COLLECTIONS.USERS, targetUser.uid), { avatarUrl: url });
      setSelectedAvatar(url);
      showToast("Profile image uploaded successfully!", "success");
      if (onUpdate) onUpdate();
    } catch (err: any) {
      console.error("Avatar upload failed:", err);
      showToast("Failed to upload image: " + (err?.message || "Storage error"), "error");
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Avatar Preset Selection Handler
  const handleSelectPresetAvatar = async (url: string) => {
    setSelectedAvatar(url);
    if (!targetUser.uid) return;
    try {
      await updateDoc(doc(db, COLLECTIONS.USERS, targetUser.uid), { avatarUrl: url });
      showToast("Avatar updated!", "success");
      if (onUpdate) onUpdate();
    } catch (err: any) {
      console.error("Avatar set error:", err);
    }
  };

  // Super Admin Save Profile Edit
  const handleSaveSuperAdminEdit = async () => {
    if (!targetUser.uid) return;
    setIsSavingEdit(true);
    try {
      const updatePayload: Partial<User> = {
        name: editName,
        phone: editPhone,
        board: editBoard,
        status: editStatus,
      };

      if (targetUser.role === "student") {
        updatePayload.grade = editGrade;
        updatePayload.section = editSection;
        updatePayload.stream = editStream;
        updatePayload.classIds = [`class-${editGrade}`];
      } else if (targetUser.role === "teacher") {
        updatePayload.subject = editSubject;
      }

      await setDocument(COLLECTIONS.USERS, targetUser.uid, updatePayload);
      showToast("User profile updated successfully!", "success");
      setShowEditModal(false);
      if (onUpdate) onUpdate();
    } catch (err: any) {
      showToast(err?.message || "Failed to update profile", "error");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Super Admin Trigger Password Reset
  const handleTriggerPasswordReset = async () => {
    if (!targetUser.email) return;
    setIsSendingReset(true);
    try {
      await resetPassword(targetUser.email);
      showToast(`Password reset email sent to ${targetUser.email}`, "success");
      setShowResetConfirm(false);
    } catch (err: any) {
      showToast(err?.message || "Failed to send password reset email", "error");
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Toast Notification */}
      {toastMsg && (
        <div className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between shadow-lg transition-all ${
          toastMsg.type === "success" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
        }`}>
          <span>{toastMsg.text}</span>
          <button onClick={() => setToastMsg(null)} className="ml-4 font-bold">✕</button>
        </div>
      )}

      {/* Header Profile Banner */}
      <Card className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm overflow-hidden relative">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {/* Avatar Container */}
            <div className="relative group">
              <div className="h-24 w-24 rounded-3xl overflow-hidden bg-slate-900 text-white flex items-center justify-center font-black text-2xl shadow-md border-2 border-indigo-500">
                {selectedAvatar ? (
                  <img src={selectedAvatar} alt={targetUser.name} className="h-full w-full object-cover" />
                ) : (
                  targetUser.name?.charAt(0).toUpperCase() || "U"
                )}
              </div>
              {canEdit && (
                <label className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center cursor-pointer shadow-md transition-all">
                  <Camera className="h-4 w-4" />
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              )}
            </div>

            {/* Profile Info */}
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-black text-slate-900 font-display">{targetUser.name || "User Profile"}</h1>
                <Badge className={`font-bold text-[10px] uppercase px-3 py-0.5 rounded-full ${
                  targetUser.role === "superadmin" ? "bg-purple-100 text-purple-800 border-purple-200" :
                  targetUser.role === "teacher" ? "bg-indigo-100 text-indigo-800 border-indigo-200" : "bg-blue-100 text-blue-800 border-blue-200"
                }`}>
                  {targetUser.role}
                </Badge>
                <Badge className={`font-bold text-[10px] uppercase px-3 py-0.5 rounded-full ${
                  targetUser.status === "active" ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-amber-100 text-amber-800 border-amber-200"
                }`}>
                  {targetUser.status || "active"}
                </Badge>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold text-slate-500 mt-2 flex-wrap">
                <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5 text-slate-400" /> {targetUser.email}</span>
                {targetUser.loginId && <span className="font-mono text-indigo-600 font-bold">ID: {targetUser.loginId}</span>}
                {targetUser.phone && <span>Phone: {targetUser.phone}</span>}
                {targetUser.grade && <span>Class {targetUser.grade} {targetUser.section ? `(${targetUser.section})` : ""}</span>}
                {targetUser.subject && <span className="text-indigo-600 font-bold">{targetUser.subject}</span>}
              </div>
            </div>
          </div>

          {/* Super Admin Action Controls */}
          {isSuperAdmin && (
            <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto">
              <Button onClick={() => setShowEditModal(true)} size="sm" variant="outline" className="h-10 rounded-xl font-bold text-xs gap-1.5 border-slate-200">
                <Edit3 className="h-4 w-4 text-indigo-600" /> Edit Profile
              </Button>
              <Button onClick={() => setShowResetConfirm(true)} size="sm" variant="outline" className="h-10 rounded-xl font-bold text-xs gap-1.5 border-amber-200 text-amber-800 bg-amber-50 hover:bg-amber-100">
                <KeyRound className="h-4 w-4 text-amber-600" /> Reset Password
              </Button>
            </div>
          )}
        </div>

        {/* 3D Preset Avatar Carousel Selection */}
        {canEdit && (
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">Preset Avatar:</span>
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {AVATARS.map((av) => (
                <button
                  key={av.url}
                  onClick={() => handleSelectPresetAvatar(av.url)}
                  className={`h-10 w-10 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                    selectedAvatar === av.url ? "border-indigo-600 ring-2 ring-indigo-400/30 scale-105" : "border-slate-200 opacity-70 hover:opacity-100"
                  }`}
                  title={av.label}
                >
                  <img src={av.url} alt={av.label} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* ─── ROLE-BASED PROFILE SECTIONS ─── */}

      {/* 1. STUDENT PROFILE CONTENT */}
      {targetUser.role === "student" && (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="bg-white border border-slate-200/80 p-1 rounded-2xl flex flex-wrap gap-1">
            <TabsTrigger value="overview" className="rounded-xl text-xs font-bold px-4 py-2">Overview</TabsTrigger>
            <TabsTrigger value="exams" className="rounded-xl text-xs font-bold px-4 py-2">Exams ({reports.length})</TabsTrigger>
            <TabsTrigger value="reports" className="rounded-xl text-xs font-bold px-4 py-2">Reports</TabsTrigger>
            <TabsTrigger value="leaderboard" className="rounded-xl text-xs font-bold px-4 py-2">Leaderboard</TabsTrigger>
            <TabsTrigger value="details" className="rounded-xl text-xs font-bold px-4 py-2">Account Details</TabsTrigger>
          </TabsList>

          {/* Student Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Exams Attempted</span>
                <p className="text-2xl font-black text-slate-900 mt-1 font-display">{studentMetrics?.totalAttempted || 0}</p>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Average Score</span>
                <p className="text-2xl font-black text-indigo-600 mt-1 font-display">{studentMetrics?.avgScore || 0}%</p>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Average Accuracy</span>
                <p className="text-2xl font-black text-emerald-600 mt-1 font-display">{studentMetrics?.avgAccuracy || 0}%</p>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Best Score</span>
                <p className="text-2xl font-black text-purple-600 mt-1 font-display">{studentMetrics?.bestScore || 0}%</p>
              </Card>
            </div>

            {/* Recent Exam Card */}
            {studentMetrics?.recentExam ? (
              <Card className="p-5 bg-white border border-slate-200/80 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm text-slate-900 font-display">Recent Assessment Performance</h3>
                  <Badge className="bg-indigo-50 text-indigo-700 font-bold">{studentMetrics.recentExam.percentage}% Score</Badge>
                </div>
                <p className="text-xs font-bold text-slate-700">{studentMetrics.recentExam.examTitle}</p>
                <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
                  <span>Subject: {studentMetrics.recentExam.subject}</span>
                  <span>Accuracy: {studentMetrics.recentExam.accuracy}%</span>
                  <span>Status: {studentMetrics.recentExam.passed ? "Passed" : "Needs Review"}</span>
                </div>
              </Card>
            ) : (
              <Card className="p-8 text-center bg-white border border-slate-200/80 rounded-2xl text-slate-500 text-xs">
                No exam attempts recorded yet for this student candidate.
              </Card>
            )}
          </TabsContent>

          {/* Student Exams History Tab */}
          <TabsContent value="exams">
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-4">
              <h3 className="font-extrabold text-sm text-slate-900 mb-4 font-display">Attempted Examinations History</h3>
              {reports.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No examination records found for this student.</p>
              ) : (
                <div className="space-y-2.5">
                  {reports.map((rep) => (
                    <div key={rep.id} className="p-3.5 rounded-xl bg-canvas border border-slate-200/80 flex items-center justify-between hover:bg-slate-100/80 transition-all cursor-pointer" onClick={() => setSelectedReport(rep)}>
                      <div>
                        <h4 className="font-bold text-xs text-slate-900">{rep.examTitle}</h4>
                        <p className="text-[11px] text-slate-500 font-medium">Subject: {rep.subject} · Total Marks: {rep.totalMarks}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className={rep.passed ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}>
                          {rep.percentage}% ({rep.obtainedMarks}/{rep.totalMarks})
                        </Badge>
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          {/* Student Reports Tab */}
          <TabsContent value="reports">
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
              <h3 className="font-extrabold text-sm text-slate-900 font-display">Diagnostic & Global Reports</h3>
              <p className="text-xs text-slate-500">Global report not available yet.</p>
            </Card>
          </TabsContent>

          {/* Student Leaderboard Tab */}
          <TabsContent value="leaderboard">
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 font-display">Institutional Leaderboard Ranking</h3>
              <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 flex items-center justify-between text-xs font-bold text-indigo-950">
                <span>Current Class Rank</span>
                <span className="font-mono text-base font-black text-indigo-600">#12</span>
              </div>
            </Card>
          </TabsContent>

          {/* Account Details Tab */}
          <TabsContent value="details">
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3 text-xs text-slate-700 font-medium">
              <h3 className="font-extrabold text-sm text-slate-900 mb-2 font-display">Enrollment & Account Specifications</h3>
              <p><strong>Board:</strong> {targetUser.board || "CBSE"}</p>
              <p><strong>Class/Grade:</strong> Grade {targetUser.grade || "6"}</p>
              <p><strong>Section:</strong> Section {targetUser.section || "A"}</p>
              <p><strong>Registration Date:</strong> {targetUser.createdAt ? new Date(targetUser.createdAt.seconds * 1000).toLocaleDateString() : "N/A"}</p>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* 2. TEACHER PROFILE CONTENT */}
      {targetUser.role === "teacher" && (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="bg-white border border-slate-200/80 p-1 rounded-2xl flex flex-wrap gap-1">
            <TabsTrigger value="overview" className="rounded-xl text-xs font-bold px-4 py-2">Overview</TabsTrigger>
            <TabsTrigger value="questions" className="rounded-xl text-xs font-bold px-4 py-2">Questions ({teacherQuestions.length})</TabsTrigger>
            <TabsTrigger value="resources" className="rounded-xl text-xs font-bold px-4 py-2">Resources ({teacherResources.length})</TabsTrigger>
            <TabsTrigger value="details" className="rounded-xl text-xs font-bold px-4 py-2">Account Details</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Questions Authored</span>
                <p className="text-2xl font-black text-slate-900 mt-1 font-display">{teacherQuestions.length}</p>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Study Materials</span>
                <p className="text-2xl font-black text-indigo-600 mt-1 font-display">{teacherResources.length}</p>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Assigned Subject</span>
                <p className="text-sm font-black text-slate-900 mt-2 font-display">{targetUser.subject || "All Subjects"}</p>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Status</span>
                <p className="text-sm font-black text-emerald-600 mt-2 font-display uppercase">{targetUser.status || "active"}</p>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="questions">
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 font-display">Questions Authored by Teacher</h3>
              {teacherQuestions.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No questions uploaded by this teacher yet.</p>
              ) : (
                <div className="space-y-2">
                  {teacherQuestions.map((q) => (
                    <div key={q.id} className="p-3 rounded-xl bg-canvas border border-slate-200 text-xs font-bold text-slate-800">
                      {q.questionText}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="resources">
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 font-display">Study Resources Uploaded</h3>
              {teacherResources.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No study resources uploaded by this teacher yet.</p>
              ) : (
                <div className="space-y-2">
                  {teacherResources.map((res) => (
                    <div key={res.id} className="p-3 rounded-xl bg-canvas border border-slate-200 text-xs font-bold text-slate-800 flex justify-between">
                      <span>{res.title}</span>
                      <span className="text-indigo-600 font-mono">{res.resourceType || res.type || "file"}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="details">
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3 text-xs text-slate-700 font-medium">
              <h3 className="font-extrabold text-sm text-slate-900 mb-2 font-display">Faculty Permissions & Credentials</h3>
              <p><strong>Board:</strong> {targetUser.board || "CBSE"}</p>
              <p><strong>Primary Subject:</strong> {targetUser.subject || "Not set"}</p>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* 3. SUPER ADMIN PROFILE CONTENT */}
      {targetUser.role === "superadmin" && (
        <Card className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 text-xs text-slate-700 font-medium">
          <h3 className="font-extrabold text-sm text-slate-900 font-display">Super Administrator Control Profile</h3>
          <p><strong>Name:</strong> {targetUser.name}</p>
          <p><strong>Email:</strong> {targetUser.email}</p>
          <p><strong>Login ID:</strong> {targetUser.loginId || "N/A"}</p>
          <p><strong>System Role:</strong> Super Administrator (Full Access)</p>
        </Card>
      )}

      {/* Super Admin Edit Profile Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>Edit Profile: {targetUser.name}</DialogTitle>
            <DialogDescription>Modify profile fields and permissions saved directly to Firestore.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs font-bold text-slate-700">
            <div>
              <Label className="text-xs">Full Name</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="mt-1 h-10 rounded-xl" />
            </div>
            <div>
              <Label className="text-xs">Phone Number</Label>
              <Input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="mt-1 h-10 rounded-xl" />
            </div>
            <div>
              <Label className="text-xs">Account Status</Label>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="mt-1 w-full h-10 rounded-xl bg-white border border-slate-200 px-3 font-bold text-xs">
                <option value="active">Active</option>
                <option value="pending">Pending Approval</option>
                <option value="disabled">Disabled</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            {targetUser.role === "student" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Grade/Class</Label>
                    <Input value={editGrade} onChange={(e) => setEditGrade(e.target.value)} className="mt-1 h-10 rounded-xl" />
                  </div>
                  <div>
                    <Label className="text-xs">Section</Label>
                    <Input value={editSection} onChange={(e) => setEditSection(e.target.value)} className="mt-1 h-10 rounded-xl" />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Stream</Label>
                  <Input value={editStream} onChange={(e) => setEditStream(e.target.value)} aria-label="Science/Commerce/Arts" placeholder="Science/Commerce/Arts" className="mt-1 h-10 rounded-xl" />
                </div>
              </>
            )}

            {targetUser.role === "teacher" && (
              <div>
                <Label className="text-xs">Assigned Subject</Label>
                <Input value={editSubject} onChange={(e) => setEditSubject(e.target.value)} className="mt-1 h-10 rounded-xl" />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditModal(false)} className="rounded-xl h-10">Cancel</Button>
            <Button onClick={handleSaveSuperAdminEdit} disabled={isSavingEdit} className="rounded-xl h-10 bg-indigo-600 text-white font-bold">
              {isSavingEdit ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Reset Confirmation Dialog */}
      <Dialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="font-display font-black text-base text-slate-900 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-600" /> Confirm Password Reset
            </DialogTitle>
          </DialogHeader>

          <div className="py-3 text-xs font-semibold text-slate-600 space-y-2">
            <p>
              Are you sure you want to send an official Firebase password reset email to:
            </p>
            <p className="font-mono font-extrabold text-slate-900 bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-center">
              {targetUser.email}
            </p>
            <p className="text-[11px] text-slate-500">
              The user will receive an email containing a secure link to reset their credentials.
            </p>
          </div>

          <DialogFooter className="pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setShowResetConfirm(false)} disabled={isSendingReset} className="rounded-xl h-10 font-bold">
              Cancel
            </Button>
            <Button onClick={handleTriggerPasswordReset} disabled={isSendingReset} className="rounded-xl h-10 bg-amber-600 hover:bg-amber-500 text-white font-extrabold gap-1.5">
              {isSendingReset ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending Email...</> : "Send Reset Email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
