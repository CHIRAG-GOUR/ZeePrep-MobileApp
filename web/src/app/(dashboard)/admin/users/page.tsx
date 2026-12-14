"use client";

import { SchoolSelect, type School } from "@/components/auth/school-select";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, deleteDocument, getCollectionCount, COLLECTIONS, inMySchool, where, orderBy, limit, startAfter } from "@/lib/firestore";
import { documentId, Timestamp } from "firebase/firestore";
import type { User, UserRole, Invitation } from "@/types";
import {
  Users, Search, Shield, Edit3, Clock, UserPlus, X, Eye, FileText, Send, Link as LinkIcon, Ban, CheckCircle2, AlertCircle, Copy,
  Wifi, WifiOff, Activity, Check, XCircle, KeyRound, Lock, UserCheck, RefreshCw, BookOpen, Info, Trash2, AlertTriangle
} from "lucide-react";
import { createInvitation, getInvitations, resendInvitation, cancelInvitation } from "@/lib/invitations";
import {
  generateTeacherRegistrationLink,
  approveTeacherRegistration,
  rejectTeacherRegistration,
  updateTeacherAcademicAssignment,
} from "@/lib/teacher-auth";
import { resetPassword } from "@/lib/auth";
import { deleteUserCompletely } from "@/lib/user-deletion";
import { useAuthStore } from "@/stores/auth-store";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import { BatchPromotionModal } from "@/components/admin/batch-promotion-modal";
import { UserProfileView } from "@/components/profile/user-profile-view";

export default function SuperAdminUsersPage() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as any) || "approvals";

  const { user: currentAdmin } = useAuthStore();
  const [activeTab, setActiveTab] = useState<"approvals" | "teachers" | "users" | "invitations" | "active">(initialTab);

  // RBAC (enforced again by the setUserRole Cloud Function and Firestore rules):
  // superadmins assign any role; admins only switch users between student and teacher.
  const [roleSavingUid, setRoleSavingUid] = useState<string | null>(null);
  const assignableRoles: UserRole[] =
    currentAdmin?.role === "superadmin" ? ["student", "teacher", "admin", "superadmin"] : ["student", "teacher"];
  const canChangeRole = (u: User) =>
    u.uid !== currentAdmin?.uid &&
    (currentAdmin?.role === "superadmin" || (currentAdmin?.role === "admin" && (u.role === "student" || u.role === "teacher")));
  // Superadmins move users between schools (their own row sets the school they work in).
  const handleSchoolChange = async (u: User, school: School) => {
    if (school.id === u.schoolId) return;
    if (!confirm(`Move ${u.name || u.email} to ${school.name}? They will only see ${school.name}'s exams, material and leaderboard.`)) return;
    try {
      await setDocument(COLLECTIONS.USERS, u.uid, { schoolId: school.id, schoolName: school.name });
      if (u.uid === currentAdmin?.uid) useAuthStore.getState().setUser({ ...currentAdmin, schoolId: school.id, schoolName: school.name });
      await refetchUsers();
      showToast(`${u.name || u.email} moved to ${school.name}`, "success");
    } catch (err) {
      showToast(`School not changed: ${err instanceof Error ? err.message : "unknown error"}`, "error");
    }
  };

  const handleRoleChange = async (u: User, role: UserRole) => {
    if (role === u.role) return;
    if (!confirm(`Change ${u.name || u.email} from ${u.role} to ${role}?`)) return;
    setRoleSavingUid(u.uid);
    try {
      await httpsCallable(functions, "setUserRole")({ uid: u.uid, role });
      await refetchUsers();
      showToast(`${u.name || u.email} is now ${role.toUpperCase()}`, "success");
    } catch (err) {
      showToast(`Role not changed: ${err instanceof Error ? err.message : "unknown error"}`, "error");
    } finally {
      setRoleSavingUid(null);
    }
  };

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [teacherStatusFilter, setTeacherStatusFilter] = useState<string>("all");

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showBatchPromoteModal, setShowBatchPromoteModal] = useState(false);
  const [showRegLinkModal, setShowRegLinkModal] = useState(false);
  const [viewDetailTeacher, setViewDetailTeacher] = useState<User | null>(null);
  const [viewingProfileUser, setViewingProfileUser] = useState<User | null>(null);

  // 2-Step Double Confirmation Deletion Modal State
  const [deletionTargetUser, setDeletionTargetUser] = useState<User | null>(null);
  const [deletionStep, setDeletionStep] = useState<1 | 2>(1);
  const [deletionConfirmInput, setDeletionConfirmInput] = useState("");
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  const [regLinkResult, setRegLinkResult] = useState<{ url: string; token: string } | null>(null);

  // Edit Teacher Academic Assignment Modal State
  const [editingTeacher, setEditingTeacher] = useState<User | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBoard, setEditBoard] = useState("CBSE");
  const [editClassIds, setEditClassIds] = useState<string[]>([]);
  const [editSections, setEditSections] = useState<string[]>([]);
  const [isSavingAssignments, setIsSavingAssignments] = useState(false);

  // Invitation Modal State
  const [inviteRole, setInviteRole] = useState<UserRole>("student");
  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invPhone, setInvPhone] = useState("");
  const [invGrade, setInvGrade] = useState("6");
  const [invSection, setInvSection] = useState("A");

  const [isSubmittingInvite, setIsSubmittingInvite] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState<{ text: string; type: "success" | "info" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "info" | "error" = "success") => {
    setNotificationMsg({ text, type });
    setTimeout(() => setNotificationMsg(null), 4500);
  };

  // Users. A school can have tens of thousands of students, so they are never downloaded whole:
  // staff and accounts waiting for approval load in full (small), students load a page at a time
  // (or by email / Login ID search), online users come from recent presence heartbeats, and totals
  // are server-side counts.
  const STUDENT_PAGE = 100;
  const [studentSearch, setStudentSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setStudentSearch(search.trim().toLowerCase()), 400);
    return () => clearTimeout(t);
  }, [search]);
  const refetchUsers = () => queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("admin-users") });

  const { data: staff = [], isLoading: isLoadingUsers } = useQuery<User[]>({
    queryKey: ["admin-users-staff"],
    queryFn: () => queryDocuments<User>(COLLECTIONS.USERS, [where("role", "in", ["teacher", "admin", "superadmin"]), ...inMySchool()]),
  });
  const { data: pendingUsers = [] } = useQuery<User[]>({
    queryKey: ["admin-users-pending"],
    queryFn: () => queryDocuments<User>(COLLECTIONS.USERS, [where("status", "==", "pending"), ...inMySchool()]),
  });
  const studentPages = useInfiniteQuery({
    queryKey: ["admin-users-students", studentSearch],
    initialPageParam: "",
    queryFn: ({ pageParam }) => {
      const c = [where("role", "==", "student"), ...inMySchool()];
      if (/^zp-/i.test(studentSearch)) return queryDocuments<User>(COLLECTIONS.USERS, [...c, where("loginId", "==", studentSearch.toUpperCase()), limit(5)]);
      if (studentSearch) c.push(where("email", ">=", studentSearch), where("email", "<=", `${studentSearch}\uf8ff`));
      return queryDocuments<User>(COLLECTIONS.USERS, [...c, orderBy("email"), ...(pageParam ? [startAfter(pageParam)] : []), limit(STUDENT_PAGE)]);
    },
    getNextPageParam: (last) => (last.length === STUDENT_PAGE ? last[last.length - 1].email : undefined),
  });
  const { data: online = [] } = useQuery<User[]>({
    queryKey: ["admin-users-online"],
    queryFn: async () => {
      // Heartbeat is every 60s and tab close can't write, so only a recent beat means online.
      const beats = await queryDocuments<{ id: string; isOnline?: boolean }>(COLLECTIONS.PRESENCE, [
        ...inMySchool(), where("lastSeenAt", ">", Timestamp.fromMillis(Date.now() - 3 * 60_000)), limit(500),
      ]).catch(() => []);
      const ids = beats.filter((b) => b.isOnline).map((b) => b.id);
      const chunks = Array.from({ length: Math.ceil(ids.length / 30) }, (_, i) => ids.slice(i * 30, i * 30 + 30));
      const found = await Promise.all(chunks.map((ch) => queryDocuments<User>(COLLECTIONS.USERS, [where(documentId(), "in", ch), ...inMySchool()])));
      return found.flat().map((u) => ({ ...u, isOnline: true }));
    },
    refetchInterval: 60_000,
  });
  const { data: totalUsers } = useQuery<number>({
    queryKey: ["admin-users-count"],
    queryFn: () => getCollectionCount(COLLECTIONS.USERS, inMySchool()),
  });
  const onlineIds = new Set(online.map((u) => u.uid));
  const byUid = new Map<string, User>();
  [...staff, ...pendingUsers, ...(studentPages.data?.pages.flat() ?? []), ...online].forEach((u) => byUid.set(u.uid, { ...u, isOnline: onlineIds.has(u.uid) }));
  const users = Array.from(byUid.values());

  // Fetch Invitations
  const { data: invitations = [], isLoading: isLoadingInvitations, refetch: refetchInvitations } = useQuery<Invitation[]>({
    queryKey: ["superadmin-invitations"],
    queryFn: async () => getInvitations(),
  });

  // Filtered Teachers
  const teachers = users.filter((u) => u.role === "teacher");
  const pendingTeachers = teachers.filter((u) => u.status === "pending" || u.approvalStatus === "pending");

  const filteredTeachers = teachers.filter((u) => {
    const matchesStatus = teacherStatusFilter === "all" || u.status === teacherStatusFilter;
    const matchesSearch =
      !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.loginId?.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesSearch =
      !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.loginId?.toLowerCase().includes(search.toLowerCase());
    return matchesRole && matchesSearch;
  }).sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));

  // Handle Deletion Modal Launch
  const handleStartDeletion = (u: User) => {
    setDeletionTargetUser(u);
    setDeletionStep(1);
    setDeletionConfirmInput("");
  };

  // Handle Final Deletion Confirmation
  const handleConfirmDeletion = async () => {
    if (!deletionTargetUser) return;
    if (deletionConfirmInput.trim().toUpperCase() !== "DELETE") {
      showToast("Please type 'DELETE' to confirm deletion.", "error");
      return;
    }

    setIsDeletingUser(true);
    try {
      const res = await deleteUserCompletely(deletionTargetUser);
      showToast(res.message, "success");
      setDeletionTargetUser(null);
      refetchUsers();
    } catch (err: any) {
      showToast(err?.message || "Failed to delete user", "error");
    } finally {
      setIsDeletingUser(false);
    }
  };

  // Handle Invitation Record Permanent Deletion
  const [deletingInvTarget, setDeletingInvTarget] = useState<Invitation | null>(null);
  const [isDeletingInv, setIsDeletingInv] = useState(false);

  const handleDeleteInvitationRecord = async () => {
    if (!deletingInvTarget?.id) return;
    setIsDeletingInv(true);
    try {
      await deleteDocument(COLLECTIONS.INVITATIONS, deletingInvTarget.id);
      showToast(`Invitation for ${deletingInvTarget.email} permanently deleted.`, "success");
      setDeletingInvTarget(null);
      refetchUsers();
    } catch (err: any) {
      showToast(err?.message || "Failed to delete invitation record", "error");
    } finally {
      setIsDeletingInv(false);
    }
  };

  // Handle Generate Registration Link (Exception Teacher)
  const handleGenerateRegistrationLink = async () => {
    try {
      const res = await generateTeacherRegistrationLink(currentAdmin?.uid || "superadmin");
      setRegLinkResult({ url: res.url, token: res.token });
      showToast("Registration Link created! Copy and send manually to teacher.", "success");
    } catch (err: any) {
      showToast(err?.message || "Failed to generate registration link", "error");
    }
  };

  // Handle Approve Teacher
  const handleApproveTeacher = async (teacherUid: string, name: string) => {
    try {
      await approveTeacherRegistration(teacherUid, currentAdmin?.uid || "superadmin");
      showToast(`Teacher registration for ${name} approved! Account is now active.`, "success");
      if (viewDetailTeacher?.uid === teacherUid) setViewDetailTeacher(null);
      refetchUsers();
    } catch (err: any) {
      showToast(err?.message || "Failed to approve teacher", "error");
    }
  };

  // Handle Reject Teacher
  const handleRejectTeacher = async (teacherUid: string, name: string) => {
    try {
      await rejectTeacherRegistration(teacherUid, currentAdmin?.uid || "superadmin");
      showToast(`Teacher registration for ${name} rejected.`, "info");
      if (viewDetailTeacher?.uid === teacherUid) setViewDetailTeacher(null);
      refetchUsers();
    } catch (err: any) {
      showToast(err?.message || "Failed to reject teacher", "error");
    }
  };

  // Handle Send Password Reset
  const handleSendPasswordReset = async (email: string) => {
    try {
      await resetPassword(email);
      showToast(`Password reset link sent to ${email}`, "success");
    } catch (err: any) {
      showToast(err?.message || "Failed to send password reset email", "error");
    }
  };

  // Students who signed up themselves wait for their school's admin.
  const pendingStudents = pendingUsers.filter((u) => u.role === "student");
  const handleStudentApproval = async (u: User, approve: boolean) => {
    try {
      await setDocument(COLLECTIONS.USERS, u.uid, approve
        ? { status: "active", approvalStatus: "approved" }
        : { status: "rejected", approvalStatus: "rejected" });
      showToast(`${u.name || u.email} ${approve ? "approved" : "rejected"}`, approve ? "success" : "info");
      refetchUsers();
    } catch {
      showToast("Could not update this student", "error");
    }
  };

  // Handle Toggle Disable/Reactivate Teacher
  const handleToggleTeacherStatus = async (teacherUid: string, currentStatus: string, name: string) => {
    const newStatus = currentStatus === "disabled" ? "active" : "disabled";
    try {
      await setDocument(COLLECTIONS.USERS, teacherUid, { status: newStatus });
      showToast(`Teacher ${name} status updated to ${newStatus.toUpperCase()}`, "info");
      refetchUsers();
    } catch (err: any) {
      showToast("Failed to update status", "error");
    }
  };

  // Open Edit Academic Assignment Modal
  const openEditAssignments = (t: User) => {
    setEditingTeacher(t);
    setEditSubject(t.subject || t.requestedSubject || (t.subjectIds && t.subjectIds[0]) || "Science");
    setEditBoard(t.board || "CBSE");
    setEditClassIds(t.classIds || (t.requestedGrade ? [`class-${t.requestedGrade}`] : ["class-6"]));
    setEditSections(t.assignedSections || (t.requestedSection ? [t.requestedSection] : ["A"]));
  };

  // Save Academic Assignments
  const handleSaveAssignments = async () => {
    if (!editingTeacher) return;
    setIsSavingAssignments(true);
    try {
      await updateTeacherAcademicAssignment(editingTeacher.uid, {
        subject: editSubject,
        subjectIds: [editSubject],
        classIds: editClassIds,
        assignedSections: editSections,
        board: editBoard,
      });
      showToast(`Academic permissions updated for ${editingTeacher.name}`, "success");
      setEditingTeacher(null);
      refetchUsers();
    } catch (err: any) {
      showToast("Failed to update assignments", "error");
    } finally {
      setIsSavingAssignments(false);
    }
  };

  // Handle Student/Admin Invitation
  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName || !invEmail) return;

    setIsSubmittingInvite(true);
    try {
      await createInvitation(
        {
          role: inviteRole,
          name: invName,
          email: invEmail,
          phone: invPhone,
          // Invitations join the inviter's school (a superadmin's current school; see the School column).
          schoolName: currentAdmin?.schoolName || "",
          grade: invGrade,
          section: invSection,
        },
        currentAdmin?.uid || "superadmin"
      );

      showToast(`Invitation emailed to ${invEmail}.`, "success");
      setShowInviteModal(false);
      setInvName("");
      setInvEmail("");
      refetchInvitations();
    } catch (err: any) {
      showToast(err?.message || "Failed to create invitation", "error");
    } finally {
      setIsSubmittingInvite(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification Banner */}
      {notificationMsg && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className={`p-4 rounded-2xl flex items-center gap-3 font-bold text-xs shadow-md border ${
            notificationMsg.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : notificationMsg.type === "error"
              ? "bg-rose-50 text-rose-800 border-rose-200"
              : "bg-blue-50 text-blue-800 border-blue-200"
          }`}
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{notificationMsg.text}</span>
        </motion.div>
      )}

      {/* Header Banner */}
      <div className="banner-gradient-blue p-8 rounded-3xl relative overflow-hidden shadow-xl border border-blue-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge className="bg-white/20 text-white border border-white/40 font-black text-[10px] uppercase tracking-wider px-3 py-1 mb-2">
            SUPER ADMIN USER & FACULTY DELETION CONTROL
          </Badge>
          <h1 className="text-3xl font-black text-white font-display tracking-tight flex items-center gap-3">
            <Users className="h-8 w-8 text-amber-300" /> Platform User & Faculty Control
          </h1>
          <p className="text-sm text-blue-100 font-medium mt-1">
            Teacher Approval Requests workflow, academic permissions, and permanent 2-step user & credential deletion.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <Button
            onClick={() => {
              setShowRegLinkModal(true);
              setRegLinkResult(null);
            }}
            className="h-12 px-5 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs shadow-lg gap-2"
          >
            <LinkIcon className="h-4 w-4" /> Create Registration Link
          </Button>

          <Button
            onClick={() => setShowInviteModal(true)}
            className="h-12 px-6 rounded-2xl bg-white hover:bg-canvas text-indigo-700 font-extrabold text-xs shadow-lg gap-2"
          >
            <UserPlus className="h-4 w-4 text-indigo-600" /> Invite Student/Admin
          </Button>
        </div>
      </div>

      <BatchPromotionModal
        isOpen={showBatchPromoteModal}
        onClose={() => setShowBatchPromoteModal(false)}
        onSuccess={() => {
          refetchUsers();
        }}
      />

      {/* Main Content Tabs Bar */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3 rounded-3xl border border-slate-200/80 shadow-xs">
          <TabsList className="bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/80 flex items-center gap-1 overflow-x-auto w-full lg:w-auto h-auto max-w-full">
            <TabsTrigger
              value="approvals"
              className="rounded-xl text-xs font-extrabold px-3.5 py-2.5 flex items-center gap-2 shrink-0 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-xs"
            >
              <UserCheck className="h-4 w-4 text-amber-600 shrink-0" /> Teacher Approvals ({pendingTeachers.length})
              {pendingTeachers.length > 0 && (
                <span className="h-4 px-1.5 bg-amber-500 text-white text-[9px] font-black rounded-full flex items-center justify-center">
                  {pendingTeachers.length}
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="teachers"
              className="rounded-xl text-xs font-extrabold px-3.5 py-2.5 flex items-center gap-2 shrink-0 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-xs"
            >
              <Shield className="h-4 w-4 text-indigo-600 shrink-0" /> All Teachers ({teachers.length})
            </TabsTrigger>

            <TabsTrigger
              value="users"
              className="rounded-xl text-xs font-extrabold px-3.5 py-2.5 flex items-center gap-2 shrink-0 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-xs"
            >
              <Users className="h-4 w-4 text-purple-600 shrink-0" /> All Users ({totalUsers ?? users.length})
              {pendingStudents.length > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 text-[10px] font-black text-white" title="Students waiting for approval">
                  {pendingStudents.length} to approve
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="invitations"
              className="rounded-xl text-xs font-extrabold px-3.5 py-2.5 flex items-center gap-2 shrink-0 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-xs"
            >
              <Send className="h-4 w-4 text-indigo-600 shrink-0" /> Invitations ({invitations.length})
            </TabsTrigger>

            <TabsTrigger
              value="active"
              className="rounded-xl text-xs font-extrabold px-3.5 py-2.5 flex items-center gap-2 shrink-0 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-xs"
            >
              <Activity className="h-4 w-4 text-emerald-600 animate-pulse shrink-0" /> Active Sessions ({online.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2 shrink-0 self-end lg:self-auto">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                aria-label="Search email or Login ID" placeholder="Search email or Login ID (ZP-...)"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-56 pl-9 rounded-xl text-xs bg-canvas border-slate-200 focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* ─── 1. TEACHER APPROVAL REQUESTS TAB ─────────────────────── */}
        <TabsContent value="approvals" className="m-0">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-amber-600" /> Teacher Approval Requests
                </h3>
                <p className="text-xs text-slate-500 font-medium">Review and authorize pending faculty registration requests from external or exception email domains.</p>
              </div>
              <Badge className="bg-amber-500 text-white font-black text-xs px-3 py-1">
                {pendingTeachers.length} Action Required
              </Badge>
            </div>

            {pendingTeachers.length === 0 ? (
              <div className="text-center py-12 space-y-3 bg-canvas rounded-2xl border border-dashed border-slate-200">
                <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                <p className="font-extrabold text-sm text-slate-800">No Pending Teacher Approval Requests</p>
                <p className="text-xs text-slate-500 font-medium max-w-sm mx-auto">
                  All faculty registrations are processed. New requests from external email domains will appear here for Super Admin approval.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-amber-50/60">
                  <TableRow>
                    <TableHead className="text-xs font-extrabold text-slate-700">Teacher</TableHead>
                    <TableHead className="text-xs font-extrabold text-slate-700">Email Domain</TableHead>
                    <TableHead className="text-xs font-extrabold text-slate-700">Subject</TableHead>
                    <TableHead className="text-xs font-extrabold text-slate-700">Requested Class & Section</TableHead>
                    <TableHead className="text-xs font-extrabold text-slate-700">Registered Date</TableHead>
                    <TableHead className="text-xs font-extrabold text-slate-700">Status</TableHead>
                    <TableHead className="text-xs font-extrabold text-slate-700 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingTeachers.map((t) => {
                    const domain = t.email.includes("@") ? t.email.split("@")[1] : "N/A";
                    return (
                      <TableRow key={t.uid} className="hover:bg-amber-50/40">
                        <TableCell>
                          <div>
                            <p className="font-extrabold text-xs text-slate-900">{t.name}</p>
                            <p className="text-[11px] text-slate-500 font-mono">{t.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-200">
                            @{domain}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs font-bold text-slate-800">{t.subject || t.requestedSubject || "General"}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs font-bold text-slate-800">
                            Class {t.grade || t.requestedGrade || "6"} ({t.section || t.requestedSection || "A"})
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 font-medium">
                          {t.createdAt ? new Date(t.createdAt.toMillis()).toLocaleDateString() : "Today"}
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-extrabold text-[10px]">
                            PENDING APPROVAL
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              onClick={() => setViewDetailTeacher(t)}
                              variant="outline"
                              size="sm"
                              className="h-8 text-[11px] font-bold gap-1 rounded-xl text-slate-700"
                            >
                              <Info className="h-3.5 w-3.5 text-indigo-600" /> Details
                            </Button>
                            <Button
                              onClick={() => handleApproveTeacher(t.uid, t.name)}
                              size="sm"
                              className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl gap-1"
                            >
                              <Check className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              onClick={() => handleRejectTeacher(t.uid, t.name)}
                              variant="outline"
                              size="sm"
                              className="h-8 border-rose-200 text-rose-700 hover:bg-rose-50 font-bold text-xs rounded-xl gap-1"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </Button>
                            <Button
                              onClick={() => handleStartDeletion(t)}
                              variant="outline"
                              size="sm"
                              className="h-8 border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-xs rounded-xl gap-1"
                              title="Permanently Delete User"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        {/* ─── 2. ALL TEACHERS TAB ─────────────────────────────────── */}
        <TabsContent value="teachers" className="m-0 space-y-6">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Status Filter:</span>
                <select
                  value={teacherStatusFilter}
                  onChange={(e) => setTeacherStatusFilter(e.target.value)}
                  className="h-8 border border-slate-200 rounded-xl text-xs font-bold bg-canvas px-2 text-slate-800"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="pending">Pending Approval</option>
                  <option value="disabled">Disabled</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <span className="text-xs text-slate-400 font-medium">Authorized Subject & Class Permission Model</span>
            </div>

            <Table>
              <TableHeader className="bg-canvas">
                <TableRow>
                  <TableHead className="text-xs font-extrabold text-slate-700">Teacher Profile</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Login ID</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Academic Assignments</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Status</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Verification</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTeachers.map((t) => (
                  <TableRow key={t.uid} className="hover:bg-canvas/80">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border border-slate-200">
                          <AvatarFallback className="bg-indigo-100 text-indigo-700 font-black text-xs">
                            {t.name?.substring(0, 2).toUpperCase() || "TCH"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-extrabold text-xs text-slate-900">{t.name}</p>
                          <p className="text-[11px] text-slate-500 font-mono">{t.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono font-bold text-xs text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md border border-indigo-100">
                        {t.loginId || "N/A"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black uppercase text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                            {t.subject || (t.subjectIds && t.subjectIds[0]) || "General"}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500">
                            Board: {t.board || "CBSE"}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-slate-600">
                          Classes: {t.classIds?.map(c => c.replace("class-", "")).join(", ") || "None"} | Sections: {t.assignedSections?.join(", ") || "A"}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        {t.status === "active" && <Badge className="bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">ACTIVE</Badge>}
                        {t.status === "pending" && <Badge className="bg-amber-100 text-amber-800 font-extrabold text-[10px]">PENDING APPROVAL</Badge>}
                        {t.status === "disabled" && <Badge className="bg-rose-100 text-rose-800 font-extrabold text-[10px]">DISABLED</Badge>}
                        {t.status === "rejected" && <Badge className="bg-slate-200 text-slate-700 font-extrabold text-[10px]">REJECTED</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>
                      {t.emailVerified ? (
                        <span className="text-[11px] font-extrabold text-emerald-600 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> Unverified
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            onClick={() => setViewingProfileUser(t)}
                            size="sm"
                            className="h-8 text-[11px] font-extrabold gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs px-3"
                          >
                            <Eye className="h-3.5 w-3.5" /> View Profile
                          </Button>

                          <Button
                            onClick={() => setViewDetailTeacher(t)}
                            variant="outline"
                            size="sm"
                            className="h-8 text-[11px] font-extrabold gap-1 rounded-xl text-slate-700 border-slate-200 hover:bg-canvas px-2.5"
                          >
                            <Info className="h-3.5 w-3.5 text-slate-500" /> Details
                          </Button>

                          <Button
                            onClick={() => openEditAssignments(t)}
                            variant="outline"
                            size="sm"
                            className="h-8 text-[11px] font-extrabold gap-1.5 rounded-xl text-slate-700 border-slate-200 hover:bg-canvas px-2.5"
                          >
                            <BookOpen className="h-3.5 w-3.5 text-slate-500" /> Assignments
                          </Button>
                        </div>

                        <div className="flex items-center justify-end">
                          <Button
                            onClick={() => handleStartDeletion(t)}
                            variant="outline"
                            size="sm"
                            className="h-7 text-[11px] font-extrabold gap-1 rounded-xl text-rose-600 border-rose-200/80 hover:bg-rose-50 hover:border-rose-300 px-2.5"
                          >
                            <Trash2 className="h-3 w-3 text-rose-600" /> Delete
                          </Button>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* ─── 3. ALL USERS TAB CONTENT ───────────────────────────── */}
        <TabsContent value="users" className="m-0">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6">
            <Table>
              <TableHeader className="bg-canvas">
                <TableRow>
                  <TableHead className="text-xs font-extrabold text-slate-700">User Profile</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Login ID</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Role</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Presence</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">School</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Status</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((u) => (
                  <TableRow key={u.uid} className="hover:bg-canvas/80">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border border-slate-200">
                          <AvatarFallback className="bg-indigo-100 text-indigo-700 font-black text-xs">
                            {u.name?.substring(0, 2).toUpperCase() || "US"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-extrabold text-xs text-slate-900">{u.name}</p>
                          <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono font-bold text-xs text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md border border-indigo-100">
                        {u.loginId || "N/A"}
                      </span>
                    </TableCell>
                    <TableCell>
                      {canChangeRole(u) ? (
                        <Select value={u.role} onValueChange={(r) => handleRoleChange(u, r as UserRole)} disabled={roleSavingUid === u.uid}>
                          <SelectTrigger className="h-7 w-32 text-[11px] font-extrabold uppercase" aria-label={`Role for ${u.name}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {assignableRoles.map((r) => (
                              <SelectItem key={r} value={r} className="text-xs uppercase">{r}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-extrabold text-[10px] uppercase">
                          {u.role}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {u.isOnline ? (
                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 font-extrabold text-[10px] gap-1">
                          <Wifi className="h-3 w-3 text-emerald-600" /> ONLINE
                        </Badge>
                      ) : (
                        <Badge className="bg-slate-100 text-slate-600 border-slate-200 font-bold text-[10px] gap-1">
                          <WifiOff className="h-3 w-3 text-slate-400" /> OFFLINE
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {currentAdmin?.role === "superadmin" ? (
                        <SchoolSelect
                          id={`school-${u.uid}`}
                          value={u.schoolId || ""}
                          onChange={(school) => handleSchoolChange(u, school)}
                          className="h-7 max-w-44 rounded-md border border-slate-200 bg-canvas px-2 text-[11px] font-bold text-slate-700"
                        />
                      ) : (
                        <span className="text-xs font-bold text-slate-700">{u.schoolName || "—"}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {u.status === "pending" && u.role === "student" ? (
                        <div className="flex items-center gap-1">
                          <Button size="sm" onClick={() => handleStudentApproval(u, true)} className="h-7 rounded-lg bg-emerald-600 px-2 text-[10px] font-extrabold text-white hover:bg-emerald-500">
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleStudentApproval(u, false)} className="h-7 rounded-lg px-2 text-[10px] font-extrabold text-rose-700">
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <Badge className={`${u.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"} font-extrabold text-[10px]`}>
                          {(u.status || "active").toUpperCase()}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          onClick={() => setViewingProfileUser(u)}
                          size="sm"
                          className="h-8 text-[11px] font-extrabold gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs px-3"
                        >
                          <Eye className="h-3.5 w-3.5" /> View Profile
                        </Button>
                        <Button
                          onClick={() => handleStartDeletion(u)}
                          variant="outline"
                          size="sm"
                          className="h-8 border-rose-200/80 text-rose-600 hover:bg-rose-50 hover:border-rose-300 font-extrabold text-[11px] rounded-xl gap-1 px-2.5"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Delete User
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {studentPages.hasNextPage && (
              <div className="flex justify-center pt-4">
                <Button variant="outline" size="sm" onClick={() => studentPages.fetchNextPage()} disabled={studentPages.isFetchingNextPage} className="rounded-xl text-xs font-bold">
                  {studentPages.isFetchingNextPage ? "Loading…" : `Load ${STUDENT_PAGE} more students`}
                </Button>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* ─── 4. INVITATIONS TAB CONTENT ─────────────────────────── */}
        <TabsContent value="invitations" className="m-0">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6">
            <Table>
              <TableHeader className="bg-canvas">
                <TableRow>
                  <TableHead className="text-xs font-extrabold text-slate-700">Invited User</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Role</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Status</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((inv) => (
                  <TableRow key={inv.id} className="hover:bg-canvas/80">
                    <TableCell>
                      <div>
                        <p className="font-extrabold text-xs text-slate-900">{inv.name}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{inv.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-indigo-50 text-indigo-700 font-extrabold text-[10px] uppercase">
                        {inv.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-amber-100 text-amber-800 font-extrabold text-[10px]">
                        {(inv.status || "pending").toUpperCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          onClick={() => {
                            const link = `${window.location.origin}/invite/${inv.token}`;
                            navigator.clipboard.writeText(link);
                            showToast("Invitation link copied!", "success");
                          }}
                          variant="outline"
                          size="sm"
                          className="h-8 text-[11px] font-extrabold rounded-xl gap-1"
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy Link
                        </Button>
                        <Button
                          onClick={() => setDeletingInvTarget(inv)}
                          variant="outline"
                          size="sm"
                          className="h-8 text-[11px] font-extrabold rounded-xl border-rose-200/80 text-rose-600 hover:bg-rose-50 hover:border-rose-300 gap-1 px-2.5"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* ─── 5. LIVE ACTIVE SESSIONS TAB CONTENT ───────────────── */}
        <TabsContent value="active" className="m-0">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
            <Table>
              <TableHeader className="bg-canvas">
                <TableRow>
                  <TableHead className="text-xs font-extrabold text-slate-700">User Profile</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Login ID</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Role</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Status</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {online.map((u) => (
                  <TableRow key={u.uid} className={`hover:bg-canvas/80 ${u.isOnline ? "bg-emerald-50/30" : ""}`}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border border-slate-200">
                          <AvatarFallback className="bg-indigo-100 text-indigo-700 font-black text-xs">
                            {u.name?.substring(0, 2).toUpperCase() || "US"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-extrabold text-xs text-slate-900">{u.name}</p>
                          <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono font-bold text-xs text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md border border-indigo-100">
                        {u.loginId || "N/A"}
                      </span>
                    </TableCell>
                    <TableCell>
                      {canChangeRole(u) ? (
                        <Select value={u.role} onValueChange={(r) => handleRoleChange(u, r as UserRole)} disabled={roleSavingUid === u.uid}>
                          <SelectTrigger className="h-7 w-32 text-[11px] font-extrabold uppercase" aria-label={`Role for ${u.name}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {assignableRoles.map((r) => (
                              <SelectItem key={r} value={r} className="text-xs uppercase">{r}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-extrabold text-[10px] uppercase">
                          {u.role}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {u.isOnline ? (
                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 font-extrabold text-[10px] gap-1">
                          <Wifi className="h-3 w-3 text-emerald-600" /> ONLINE
                        </Badge>
                      ) : (
                        <Badge className="bg-slate-100 text-slate-600 border-slate-200 font-bold text-[10px] gap-1">
                          <WifiOff className="h-3 w-3 text-slate-400" /> OFFLINE
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        onClick={() => handleStartDeletion(u)}
                        variant="outline"
                        size="sm"
                        className="h-8 border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-xs rounded-xl gap-1"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Delete User
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ─── 2-STEP DOUBLE CONFIRMATION USER DELETION MODAL ──────── */}
      {deletionTargetUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4"
          >
            {/* Step 1 of 2: Initial Warning Confirmation */}
            {deletionStep === 1 && (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-amber-600">
                    <AlertTriangle className="h-6 w-6" />
                    <h3 className="font-black text-base text-slate-900">Step 1 of 2: Delete User Confirmation</h3>
                  </div>
                  <button onClick={() => setDeletionTargetUser(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-2 text-xs text-amber-950">
                  <p className="font-black text-amber-900 text-sm">Are you sure you want to delete this user?</p>
                  <p className="font-medium text-slate-700">
                    User: <strong>{deletionTargetUser.name}</strong> (<span className="font-mono text-indigo-700">{deletionTargetUser.email}</span>)
                  </p>
                  <p className="text-[11px] text-amber-800 leading-relaxed pt-1">
                    Deleting a user will purge their profile, login records, and role permissions. Proceed to step 2 to confirm permanent removal from Firebase.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button variant="ghost" onClick={() => setDeletionTargetUser(null)} className="h-10 text-xs font-bold">
                    Cancel
                  </Button>
                  <Button
                    onClick={() => setDeletionStep(2)}
                    className="h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-md"
                  >
                    Proceed to Step 2 →
                  </Button>
                </div>
              </>
            )}

            {/* Step 2 of 2: Final Confirmation with Type-to-Confirm */}
            {deletionStep === 2 && (
              <>
                <div className="flex items-center justify-between border-b border-rose-100 pb-3">
                  <div className="flex items-center gap-2 text-rose-600">
                    <Trash2 className="h-6 w-6" />
                    <h3 className="font-black text-base text-rose-950">Step 2 of 2: FINAL PERMANENT DELETION</h3>
                  </div>
                  <button onClick={() => setDeletionTargetUser(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-3 text-xs text-rose-950">
                  <p className="font-black text-rose-900 text-sm flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 text-rose-600" /> Irreversible Firebase Account Purge
                  </p>
                  <p className="text-[11px] text-rose-800 leading-relaxed font-medium">
                    This action will permanently delete <strong>{deletionTargetUser.name}</strong>'s user record, password, and Firebase Authentication credentials. The account cannot be recovered.
                  </p>
                  <div className="space-y-1 pt-1">
                    <label className="text-[10px] font-black uppercase text-rose-900">
                      Type <span className="font-mono bg-white px-1 py-0.5 rounded border border-rose-300">DELETE</span> below to confirm:
                    </label>
                    <Input
                      type="text"
                      aria-label="Type DELETE" placeholder="Type DELETE"
                      value={deletionConfirmInput}
                      onChange={(e) => setDeletionConfirmInput(e.target.value)}
                      className="h-10 bg-white border-rose-300 font-mono text-xs text-rose-900 uppercase font-bold"
                    />
                  </div>
                </div>

                <div className="flex justify-between items-center gap-2 pt-2 border-t border-slate-100">
                  <Button variant="ghost" onClick={() => setDeletionStep(1)} className="h-10 text-xs font-bold text-slate-500">
                    ← Back
                  </Button>

                  <Button
                    onClick={handleConfirmDeletion}
                    disabled={isDeletingUser || deletionConfirmInput.trim().toUpperCase() !== "DELETE"}
                    className="h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-md disabled:opacity-50"
                  >
                    {isDeletingUser ? "Deleting from Firebase..." : "PERMANENTLY DELETE USER"}
                  </Button>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}

      {/* ─── VIEW TEACHER REQUEST DETAILS MODAL ───────────────────── */}
      {viewDetailTeacher && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-lg text-slate-900 flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-indigo-600" /> Teacher Approval Request Details
                </h3>
                <p className="text-xs text-slate-500 font-medium">Detailed registration request for {viewDetailTeacher.name}.</p>
              </div>
              <button onClick={() => setViewDetailTeacher(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 bg-canvas p-4 rounded-2xl border border-slate-200">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase block">Full Name</span>
                  <p className="font-extrabold text-sm text-slate-900">{viewDetailTeacher.name}</p>
                </div>
                <div>
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase block">Email Address</span>
                  <p className="font-mono font-bold text-xs text-indigo-700">{viewDetailTeacher.email}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase block">Subject</span>
                  <p className="font-bold text-slate-800">{viewDetailTeacher.subject || viewDetailTeacher.requestedSubject || "General"}</p>
                </div>
                <div>
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase block">Requested Class & Section</span>
                  <p className="font-bold text-slate-800">Class {viewDetailTeacher.grade || viewDetailTeacher.requestedGrade || "6"} ({viewDetailTeacher.section || viewDetailTeacher.requestedSection || "A"})</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase block">Stream</span>
                  <p className="font-bold text-slate-800">{viewDetailTeacher.stream || viewDetailTeacher.requestedStream || "N/A"}</p>
                </div>
                <div>
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase block">Email Domain</span>
                  <p className="font-mono font-bold text-amber-800">@{viewDetailTeacher.email.split("@")[1] || "N/A"}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase block">Registration Date</span>
                  <p className="font-medium text-slate-600">{viewDetailTeacher.createdAt ? new Date(viewDetailTeacher.createdAt.toMillis()).toLocaleString() : "Today"}</p>
                </div>
                <div>
                  <span className="font-extrabold text-[10px] text-slate-400 uppercase block">Verification Status</span>
                  <p className={`font-bold ${viewDetailTeacher.emailVerified ? "text-emerald-600" : "text-slate-500"}`}>
                    {viewDetailTeacher.emailVerified ? "✓ Email Verified" : "Unverified"}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setViewDetailTeacher(null)} className="h-10 text-xs font-bold">
                Close
              </Button>

              {(viewDetailTeacher.status === "pending" || viewDetailTeacher.approvalStatus === "pending") && (
                <>
                  <Button
                    onClick={() => handleRejectTeacher(viewDetailTeacher.uid, viewDetailTeacher.name)}
                    variant="outline"
                    className="h-10 border-rose-200 text-rose-700 hover:bg-rose-50 font-bold text-xs rounded-xl gap-1"
                  >
                    <XCircle className="h-4 w-4" /> Reject Request
                  </Button>
                  <Button
                    onClick={() => handleApproveTeacher(viewDetailTeacher.uid, viewDetailTeacher.name)}
                    className="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl gap-1"
                  >
                    <Check className="h-4 w-4" /> Approve Teacher Request
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── CREATE REGISTRATION LINK MODAL ───────────────────────── */}
      {showRegLinkModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-lg text-slate-900 flex items-center gap-2">
                  <LinkIcon className="h-5 w-5 text-indigo-600" /> Exception Teacher Registration Link
                </h3>
                <p className="text-xs text-slate-500">Generate a single-use registration URL for non-trusted domain teachers.</p>
              </div>
              <button onClick={() => setShowRegLinkModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            {!regLinkResult ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed bg-canvas p-4 rounded-2xl border border-slate-200">
                  This generates a secure, single-use URL link (valid for 7 days). The exception teacher opens this link, creates their own password, and submits a registration request. The request will appear in your <strong>Pending Approvals</strong> list.
                </p>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="ghost" onClick={() => setShowRegLinkModal(false)} className="h-10 text-xs font-bold">
                    Cancel
                  </Button>
                  <Button onClick={handleGenerateRegistrationLink} className="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl gap-2">
                    Generate Registration URL <LinkIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2">
                  <p className="text-xs font-black text-emerald-900">✅ Registration Link Generated!</p>
                  <Input value={regLinkResult.url} readOnly className="h-10 text-xs font-mono bg-white border-emerald-200 rounded-xl" />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    onClick={() => {
                      navigator.clipboard.writeText(regLinkResult.url);
                      showToast("Registration link copied to clipboard!", "success");
                    }}
                    className="h-10 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl gap-2"
                  >
                    <Copy className="h-4 w-4" /> Copy Link
                  </Button>
                  <Button onClick={() => setShowRegLinkModal(false)} className="h-10 px-4 bg-slate-900 text-white font-bold text-xs rounded-xl">
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── EDIT ACADEMIC ASSIGNMENT MODAL ───────────────────────── */}
      {editingTeacher && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-indigo-600" /> Edit Academic Assignment
                </h3>
                <p className="text-xs text-slate-500">Authorize subject, classes, sections, and board permissions for {editingTeacher.name}.</p>
              </div>
              <button onClick={() => setEditingTeacher(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-700">Primary Subject Permission</label>
                <select
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full h-10 border border-slate-200 rounded-xl text-xs font-bold bg-canvas px-3 text-slate-800"
                >
                  <option value="Mathematics">Mathematics</option>
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Biology">Biology</option>
                  <option value="Science">Science</option>
                  <option value="English">English</option>
                  <option value="Social Studies">Social Studies</option>
                  <option value="Computer Science">Computer Science</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-700">Education Board</label>
                <select
                  value={editBoard}
                  onChange={(e) => setEditBoard(e.target.value)}
                  className="w-full h-10 border border-slate-200 rounded-xl text-xs font-bold bg-canvas px-3 text-slate-800"
                >
                  <option value="CBSE">CBSE</option>
                  <option value="ICSE">ICSE</option>
                  <option value="State Board">State Board</option>
                  <option value="IB">IB</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-700">Assigned Classes</label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {["6", "7", "8", "9", "10", "11", "12"].map((cls) => {
                    const classId = `class-${cls}`;
                    const isSelected = editClassIds.includes(classId);
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => {
                          if (isSelected) setEditClassIds(editClassIds.filter((c) => c !== classId));
                          else setEditClassIds([...editClassIds, classId]);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                          isSelected ? "bg-indigo-600 text-white border-indigo-600 shadow-xs" : "bg-canvas text-slate-700 border-slate-200"
                        }`}
                      >
                        Class {cls}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-700">Assigned Sections</label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {["A", "B", "C", "D", "E"].map((sec) => {
                    const isSelected = editSections.includes(sec);
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          if (isSelected) setEditSections(editSections.filter((s) => s !== sec));
                          else setEditSections([...editSections, sec]);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                          isSelected ? "bg-purple-600 text-white border-purple-600 shadow-xs" : "bg-canvas text-slate-700 border-slate-200"
                        }`}
                      >
                        Section {sec}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button variant="ghost" onClick={() => setEditingTeacher(null)} className="h-10 text-xs font-bold">
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveAssignments}
                  disabled={isSavingAssignments}
                  className="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl"
                >
                  {isSavingAssignments ? "Saving..." : "Save Academic Permissions"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── INVITE STUDENT/ADMIN MODAL ─────────────────────────── */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-base text-slate-900">Invite Student or Administrator</h3>
              <button onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSendInvitation} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-700">Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as any)}
                  className="w-full h-10 border border-slate-200 rounded-xl text-xs font-bold bg-canvas px-3 text-slate-800"
                >
                  <option value="student">Student</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-700">Name</label>
                <Input value={invName} onChange={(e) => setInvName(e.target.value)} required aria-label="Full Name" placeholder="Full Name" className="h-10 text-xs rounded-xl" />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-700">Email Address</label>
                <Input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} required aria-label="email@school.com" placeholder="email@school.com" className="h-10 text-xs rounded-xl" />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setShowInviteModal(false)} className="h-10 text-xs font-bold">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmittingInvite} className="h-10 px-5 bg-indigo-600 text-white font-bold text-xs rounded-xl">
                  {isSubmittingInvite ? "Generating..." : "Generate Invitation Link"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── FULL USER PROFILE VIEW & EDIT MODAL FOR SUPER ADMIN ─── */}
      <Dialog open={!!viewingProfileUser} onOpenChange={(open) => { if (!open) setViewingProfileUser(null); }}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto rounded-3xl p-6">
          <DialogHeader className="sr-only">
            <DialogTitle>User Profile Management</DialogTitle>
          </DialogHeader>
          {viewingProfileUser && (
            <UserProfileView
              user={viewingProfileUser}
              isSuperAdminViewer={true}
              onUpdate={() => {
                refetchUsers();
              }}
              onCloseModal={() => setViewingProfileUser(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* ─── PERMANENT INVITATION DELETION CONFIRMATION DIALOG ─── */}
      <Dialog open={!!deletingInvTarget} onOpenChange={(open) => { if (!open) setDeletingInvTarget(null); }}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="font-display font-black text-base text-slate-900 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600" /> Permanently Delete Invitation
            </DialogTitle>
          </DialogHeader>

          <div className="py-3 text-xs font-semibold text-slate-600 space-y-2">
            <p>Are you sure you want to permanently delete this invitation record for:</p>
            <p className="font-mono font-extrabold text-slate-900 bg-canvas border border-slate-200 p-2.5 rounded-xl text-center">
              {deletingInvTarget?.name} ({deletingInvTarget?.email})
            </p>
            <p className="text-[11px] text-slate-500">
              Role: <span className="font-bold uppercase text-slate-700">{deletingInvTarget?.role}</span> | Status: <span className="font-bold uppercase text-amber-700">{deletingInvTarget?.status || "pending"}</span>
            </p>
            <p className="text-[11px] text-slate-500">
              This will permanently remove the invitation document from Firebase.
            </p>
          </div>

          <DialogFooter className="pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setDeletingInvTarget(null)} disabled={isDeletingInv} className="rounded-xl h-10 font-bold">
              Cancel
            </Button>
            <Button onClick={handleDeleteInvitationRecord} disabled={isDeletingInv} className="rounded-xl h-10 bg-rose-600 hover:bg-rose-500 text-white font-extrabold gap-1.5">
              {isDeletingInv ? "Deleting..." : "Permanently Delete Invitation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
