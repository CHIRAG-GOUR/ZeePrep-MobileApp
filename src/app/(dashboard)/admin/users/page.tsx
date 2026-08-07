"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, deleteDocument, COLLECTIONS } from "@/lib/firestore";
import { addDoc, collection, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { User, UserRole, Invitation, InvitationStatus } from "@/types";
import {
  Users, Search, Shield, Key, Edit3, Trash2, Clock,
  UserPlus, X, Eye, FileText, Send, Link, Ban, CheckCircle2, AlertCircle, Copy
} from "lucide-react";
import { createInvitation, getInvitations, resendInvitation, cancelInvitation } from "@/lib/invitations";
import { useAuthStore } from "@/stores/auth-store";
import { BatchPromotionModal } from "@/components/admin/batch-promotion-modal";

export default function SuperAdminUsersPage() {
  const queryClient = useQueryClient();
  const { user: currentAdmin } = useAuthStore();
  const [activeTab, setActiveTab] = useState<"users" | "invitations">("invitations");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [invitationStatusFilter, setInvitationStatusFilter] = useState<string>("all");

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showBatchPromoteModal, setShowBatchPromoteModal] = useState(false);
  const [inviteRole, setInviteRole] = useState<UserRole>("teacher");

  // Invitation Form State - Common
  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invPhone, setInvPhone] = useState("");
  const [invSchool, setInvSchool] = useState("CCWS");

  // Invitation Form State - Admin
  const [invPermissions, setInvPermissions] = useState<string[]>(["manage_teachers", "manage_students", "view_reports"]);

  // Invitation Form State - Teacher
  const [invAcademicSession, setInvAcademicSession] = useState("2026-2027");
  const [invBoard, setInvBoard] = useState("CBSE");
  const [invClasses, setInvClasses] = useState<string[]>(["6", "7"]);
  const [invSections, setInvSections] = useState<string[]>(["A", "B"]);
  const [invSubjects, setInvSubjects] = useState<string[]>(["Science", "Mathematics"]);
  const [invEmployeeId, setInvEmployeeId] = useState("");

  // Invitation Form State - Student
  const [invRollNumber, setInvRollNumber] = useState("");
  const [invAdmissionNumber, setInvAdmissionNumber] = useState("");
  const [invGrade, setInvGrade] = useState("6");
  const [invSection, setInvSection] = useState("A");
  const [invStream, setInvStream] = useState("");
  const [invParentEmail, setInvParentEmail] = useState("");

  const [isSubmittingInvite, setIsSubmittingInvite] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [notificationMsg, setNotificationMsg] = useState<{ text: string; type: "success" | "info" | "error" } | null>(null);
  const [createdInviteResult, setCreatedInviteResult] = useState<{
    name: string;
    email: string;
    role: string;
    token: string;
    url: string;
    initialUserId?: string;
    initialPassword?: string;
  } | null>(null);

  const showToast = (text: string, type: "success" | "info" | "error" = "success") => {
    setNotificationMsg({ text, type });
    setTimeout(() => setNotificationMsg(null), 4000);
  };

  // Fetch Users
  const { data: users = [], isLoading: isLoadingUsers } = useQuery<User[]>({
    queryKey: ["superadmin-users"],
    queryFn: async () => queryDocuments<User>(COLLECTIONS.USERS, []),
  });

  // Fetch Invitations
  const { data: invitations = [], isLoading: isLoadingInvitations, refetch: refetchInvitations } = useQuery<Invitation[]>({
    queryKey: ["superadmin-invitations"],
    queryFn: async () => getInvitations(),
  });

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesSearch =
      !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase());
    return matchesRole && matchesSearch;
  });

  const filteredInvitations = invitations.filter((inv) => {
    const matchesStatus = invitationStatusFilter === "all" || inv.status === invitationStatusFilter;
    const matchesSearch =
      !search ||
      inv.name?.toLowerCase().includes(search.toLowerCase()) ||
      inv.email?.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Handle Send Role Invitation
  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName || !invEmail) return;

    setIsSubmittingInvite(true);
    try {
      const invResult = await createInvitation(
        {
          role: inviteRole,
          name: invName,
          email: invEmail,
          phone: invPhone,
          schoolName: invSchool,
          permissions: invPermissions,
          academicSession: invAcademicSession,
          board: invBoard,
          assignedClasses: invClasses,
          assignedSections: invSections,
          assignedSubjects: invSubjects,
          employeeId: invEmployeeId,
          rollNumber: invRollNumber,
          admissionNumber: invAdmissionNumber,
          grade: invGrade,
          section: invSection,
          stream: invStream,
          parentEmail: invParentEmail,
        },
        currentAdmin?.uid || "superadmin"
      );

      const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://zeeprep01.web.app";
      const inviteUrl = `${baseUrl}/invite/${invResult.token}`;

      setCreatedInviteResult({
        name: invName,
        email: invEmail,
        role: inviteRole,
        token: invResult.token,
        url: inviteUrl,
        initialUserId: invResult.initialUserId,
        initialPassword: invResult.initialPassword,
      });

      showToast(`Invitation created & email dispatched to ${invEmail}!`, "success");
      setShowInviteModal(false);
      setInvName("");
      setInvEmail("");
      setInvPhone("");
      refetchInvitations();
    } catch (err) {
      console.error("Error creating invitation:", err);
      showToast("Failed to create invitation", "error");
    } finally {
      setIsSubmittingInvite(false);
    }
  };

  const handleCopyLink = (token: string) => {
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://zeeprep01.web.app";
    const link = `${baseUrl}/invite/${token}`;
    navigator.clipboard.writeText(link);
    setCopiedToken(token);
    showToast(`Invitation link copied to clipboard!`, "success");
    setTimeout(() => setCopiedToken(null), 2500);
  };

  const handleResend = async (token: string, email: string) => {
    try {
      await resendInvitation(token, currentAdmin?.uid || "superadmin");
      showToast(`Invitation email resent successfully to ${email}!`, "success");
      refetchInvitations();
    } catch (err) {
      showToast(`Failed to resend invitation`, "error");
    }
  };

  const handleCancel = async (token: string, email: string) => {
    try {
      await cancelInvitation(token, currentAdmin?.uid || "superadmin");
      showToast(`Invitation for ${email} cancelled.`, "info");
      refetchInvitations();
    } catch (err) {
      showToast(`Failed to cancel invitation`, "error");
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
            SUPER ADMIN USER CONTROL & INVITATIONS
          </Badge>
          <h1 className="text-3xl font-black text-white font-display tracking-tight flex items-center gap-3">
            <Users className="h-8 w-8 text-amber-300" /> Platform User Management
          </h1>
          <p className="text-sm text-blue-100 font-medium mt-1">
            Enterprise invitation workflow. Create role-tailored invitations for Admins, Teachers, and Students.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <Button
            onClick={() => setShowBatchPromoteModal(true)}
            variant="outline"
            className="h-12 px-5 rounded-2xl bg-indigo-900/40 hover:bg-indigo-900/60 text-white font-extrabold text-xs shadow-lg gap-2 border-indigo-400/40"
          >
            <Shield className="h-4 w-4 text-indigo-300" /> 1-Click Batch Promotion
          </Button>

          <Button
            onClick={() => setShowInviteModal(true)}
            className="h-12 px-6 rounded-2xl bg-white hover:bg-slate-50 text-indigo-700 font-extrabold text-xs shadow-lg gap-2"
          >
            <UserPlus className="h-4 w-4 text-indigo-600" /> Invite New User
          </Button>
        </div>
      </div>

      <BatchPromotionModal
        isOpen={showBatchPromoteModal}
        onClose={() => setShowBatchPromoteModal(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["superadmin-users"] });
        }}
      />

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
          <TabsList className="bg-slate-100 p-1 rounded-xl">
            <TabsTrigger value="invitations" className="rounded-lg text-xs font-bold px-4 py-2 flex items-center gap-2">
              <Send className="h-4 w-4 text-indigo-600" /> Invitations Roster ({invitations.length})
            </TabsTrigger>
            <TabsTrigger value="users" className="rounded-lg text-xs font-bold px-4 py-2 flex items-center gap-2">
              <Users className="h-4 w-4 text-purple-600" /> Active Platform Users ({users.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 w-60 pl-9 rounded-xl text-xs bg-slate-50 border-slate-200"
              />
            </div>
          </div>
        </div>

        {/* INVITATIONS TAB CONTENT */}
        <TabsContent value="invitations" className="m-0">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Filter Status:</span>
                <select
                  value={invitationStatusFilter}
                  onChange={(e) => setInvitationStatusFilter(e.target.value)}
                  className="h-8 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 px-2 text-slate-800"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="accepted">Accepted</option>
                  <option value="expired">Expired</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <span className="text-xs text-slate-400 font-medium">Single-Use Security Token Enabled</span>
            </div>

            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="text-xs font-extrabold text-slate-700">Invited User</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Role</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">School</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Status</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Expires</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvitations.map((inv) => (
                  <TableRow key={inv.id} className="hover:bg-slate-50/80">
                    <TableCell>
                      <div>
                        <p className="font-extrabold text-xs text-slate-900">{inv.name}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{inv.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-extrabold text-[10px] uppercase">
                        {inv.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-bold text-slate-700">{inv.schoolName || "CCWS"}</span>
                    </TableCell>
                    <TableCell>
                      {inv.status === "pending" && <Badge className="bg-amber-100 text-amber-800 font-extrabold text-[10px]">PENDING</Badge>}
                      {inv.status === "accepted" && <Badge className="bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">ACCEPTED</Badge>}
                      {inv.status === "expired" && <Badge className="bg-slate-100 text-slate-600 font-extrabold text-[10px]">EXPIRED</Badge>}
                      {inv.status === "cancelled" && <Badge className="bg-rose-100 text-rose-800 font-extrabold text-[10px]">CANCELLED</Badge>}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 font-medium">
                      {inv.expiresAt ? new Date(inv.expiresAt.toMillis()).toLocaleDateString() : "7 days"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          onClick={() => handleCopyLink(inv.token)}
                          variant="outline"
                          size="sm"
                          className="h-8 text-[11px] font-bold gap-1 rounded-xl text-slate-700"
                        >
                          <Copy className="h-3.5 w-3.5 text-indigo-600" />
                          {copiedToken === inv.token ? "Copied!" : "Copy Link"}
                        </Button>

                        <Button
                          onClick={() => {
                            const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://zeeprep01.web.app";
                            window.open(`${baseUrl}/invite/${inv.token}`, "_blank");
                          }}
                          variant="outline"
                          size="sm"
                          className="h-8 text-[11px] font-bold gap-1 rounded-xl text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        >
                          <Eye className="h-3.5 w-3.5 text-emerald-600" /> Open Link
                        </Button>

                        {inv.status === "pending" && (
                          <>
                            <Button
                              onClick={() => handleResend(inv.token, inv.email)}
                              variant="outline"
                              size="sm"
                              className="h-8 text-[11px] font-bold gap-1 rounded-xl text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                            >
                              <Send className="h-3.5 w-3.5 text-indigo-600" /> Resend
                            </Button>
                            <Button
                              onClick={() => handleCancel(inv.token, inv.email)}
                              variant="outline"
                              size="sm"
                              className="h-8 text-[11px] font-bold gap-1 rounded-xl text-rose-700 border-rose-200 hover:bg-rose-50"
                            >
                              <Ban className="h-3.5 w-3.5 text-rose-600" /> Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* USERS TAB CONTENT */}
        <TabsContent value="users" className="m-0">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="text-xs font-extrabold text-slate-700">User Profile</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Role</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">School</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Status</TableHead>
                  <TableHead className="text-xs font-extrabold text-slate-700">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((u) => (
                  <TableRow key={u.uid} className="hover:bg-slate-50/80">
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
                      <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-extrabold text-[10px] uppercase">
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell><span className="text-xs font-bold text-slate-700">{u.schoolName || "CCWS"}</span></TableCell>
                    <TableCell>
                      <Badge className="bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">ACTIVE</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 font-medium">
                      {u.createdAt ? new Date(u.createdAt.toMillis()).toLocaleDateString() : "Active"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ROLE-TAILORED INVITATION MODAL */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-xl w-full border border-slate-200 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-lg text-slate-900 flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-indigo-600" /> Invite User by Role
                </h3>
                <p className="text-xs text-slate-500">Generate a secure single-use invitation link with role-tailored fields.</p>
              </div>
              <button onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Role Selection Tabs inside Modal */}
            <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setInviteRole("teacher")}
                className={`py-2 text-xs font-extrabold rounded-xl transition-all ${inviteRole === "teacher" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                Teacher / Faculty
              </button>
              <button
                type="button"
                onClick={() => setInviteRole("student")}
                className={`py-2 text-xs font-extrabold rounded-xl transition-all ${inviteRole === "student" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => setInviteRole("admin")}
                className={`py-2 text-xs font-extrabold rounded-xl transition-all ${inviteRole === "admin" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                Administrator
              </button>
            </div>

            <form onSubmit={handleSendInvitation} className="space-y-4">
              {/* Common Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-800 uppercase">Full Name</label>
                  <Input value={invName} onChange={(e) => setInvName(e.target.value)} required placeholder="Full Name" className="h-10 text-xs rounded-xl" />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-800 uppercase">Email Address</label>
                  <Input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} required placeholder="user@school.com" className="h-10 text-xs rounded-xl" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-800 uppercase">Phone Number</label>
                  <Input value={invPhone} onChange={(e) => setInvPhone(e.target.value)} placeholder="+91 9876543210" className="h-10 text-xs rounded-xl" />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-800 uppercase">School Branch</label>
                  <select
                    value={invSchool}
                    onChange={(e) => setInvSchool(e.target.value)}
                    className="w-full h-10 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 px-3"
                  >
                    <option value="CCWS">Cambridge Court World School (CCWS)</option>
                    <option value="CCIS">Cambridge Court International School (CCIS)</option>
                    <option value="CCHS">Cambridge Court High School (CCHS)</option>
                  </select>
                </div>
              </div>

              {/* TEACHER SPECIFIC FIELDS */}
              {inviteRole === "teacher" && (
                <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-2xl space-y-3">
                  <p className="text-xs font-extrabold text-indigo-900">Teacher & Faculty Details</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Employee ID</label>
                      <Input value={invEmployeeId} onChange={(e) => setInvEmployeeId(e.target.value)} placeholder="EMP-1042" className="h-9 text-xs rounded-xl bg-white" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Board</label>
                      <Input value={invBoard} onChange={(e) => setInvBoard(e.target.value)} placeholder="CBSE" className="h-9 text-xs rounded-xl bg-white" />
                    </div>
                  </div>
                </div>
              )}

              {/* STUDENT SPECIFIC FIELDS */}
              {inviteRole === "student" && (
                <div className="p-4 bg-purple-50/60 border border-purple-100 rounded-2xl space-y-3">
                  <p className="text-xs font-extrabold text-purple-900">Student Enrolment Details</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Class / Grade</label>
                      <select value={invGrade} onChange={(e) => setInvGrade(e.target.value)} className="w-full h-9 border border-slate-200 rounded-xl text-xs bg-white px-2 font-bold">
                        <option value="6">Class 6</option>
                        <option value="7">Class 7</option>
                        <option value="8">Class 8</option>
                        <option value="9">Class 9</option>
                        <option value="10">Class 10</option>
                        <option value="11">Class 11</option>
                        <option value="12">Class 12</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Section</label>
                      <Input value={invSection} onChange={(e) => setInvSection(e.target.value)} placeholder="A" className="h-9 text-xs rounded-xl bg-white" />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setShowInviteModal(false)} className="h-10 px-4 text-xs font-bold">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmittingInvite} className="h-10 px-6 bg-indigo-600 text-white font-bold text-xs rounded-xl gap-2">
                  {isSubmittingInvite ? "Dispatching..." : <>Send Invitation Email <Send className="h-4 w-4" /></>}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATED INVITATION RESULT MODAL */}
      {createdInviteResult && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900">Invitation Link Created!</h3>
                  <p className="text-xs text-slate-500 font-medium">Single-use token generated & stored in database.</p>
                </div>
              </div>
              <button onClick={() => setCreatedInviteResult(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Invited User:</span>
                <span className="font-extrabold text-slate-900">{createdInviteResult.name}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Email Address:</span>
                <span className="font-mono text-indigo-600 font-bold">{createdInviteResult.email}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Assigned Role:</span>
                <Badge className="bg-indigo-100 text-indigo-700 font-black uppercase text-[10px]">
                  {createdInviteResult.role}
                </Badge>
              </div>
            </div>

            {createdInviteResult.initialUserId && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-emerald-800 tracking-wider">🔑 Unique Initial Credentials</span>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      const text = `ZeePrep LMS Initial Credentials:\nUser ID: ${createdInviteResult.initialUserId}\nEmail: ${createdInviteResult.email}\nInitial Password: ${createdInviteResult.initialPassword}\nPortal Link: ${createdInviteResult.url}`;
                      navigator.clipboard.writeText(text);
                      showToast("Credentials copied to clipboard!", "success");
                    }}
                    className="h-6 px-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 rounded-lg gap-1"
                  >
                    <Copy className="h-3 w-3" /> Copy Credentials
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[10px] text-slate-500 font-bold block uppercase">Initial User ID</span>
                    <span className="font-mono font-extrabold text-indigo-600 text-sm">{createdInviteResult.initialUserId}</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[10px] text-slate-500 font-bold block uppercase">Initial Password</span>
                    <span className="font-mono font-extrabold text-emerald-600 text-sm">{createdInviteResult.initialPassword}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-700 uppercase">Direct Registration Link</label>
              <div className="flex items-center gap-2">
                <Input value={createdInviteResult.url} readOnly className="h-10 text-xs font-mono bg-slate-100 rounded-xl" />
                <Button
                  onClick={() => handleCopyLink(createdInviteResult.token)}
                  className="h-10 px-4 bg-indigo-600 text-white font-bold text-xs rounded-xl shrink-0 gap-1"
                >
                  <Copy className="h-4 w-4" /> Copy
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                onClick={() => window.open(createdInviteResult.url, "_blank")}
                className="h-10 px-4 text-xs font-bold text-emerald-700 border-emerald-200 hover:bg-emerald-50 rounded-xl gap-1.5"
              >
                <Eye className="h-4 w-4" /> Open Invitation Link in New Tab
              </Button>
              <Button
                onClick={() => setCreatedInviteResult(null)}
                className="h-10 px-5 bg-slate-900 text-white font-bold text-xs rounded-xl"
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
