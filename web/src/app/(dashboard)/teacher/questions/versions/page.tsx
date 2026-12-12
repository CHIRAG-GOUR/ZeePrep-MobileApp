"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Layers,
  Archive,
  RotateCcw,
  Trash2,
  Edit2,
  Calendar,
  User,
  FileSpreadsheet,
  CheckCircle2,
  Eye,
  ArrowLeft,
  Plus,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import {
  getQuestionBankVersions,
  updateQuestionBankVersion,
  archiveQuestionBankVersion,
  deleteQuestionBankVersion,
} from "@/services/question-version.service";
import type { QuestionBankVersion, Question } from "@/types";
import { queryDocuments, COLLECTIONS } from "@/lib/firestore";
import Link from "next/link";
import { ROUTES } from "@/lib/constants";

export default function QuestionBankVersionsPage() {
  const [versions, setVersions] = useState<QuestionBankVersion[]>([]);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit Version Modal
  const [editingVersion, setEditingVersion] = useState<QuestionBankVersion | null>(null);
  const [editName, setEditName] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  // Preview Questions Modal
  const [previewVersion, setPreviewVersion] = useState<QuestionBankVersion | null>(null);

  // Delete Confirmation Modal
  const [deleteVersionId, setDeleteVersionId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const vList = await getQuestionBankVersions();
      const qList = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, []);
      setVersions(vList);
      setAllQuestions(qList);
    } catch (err) {
      console.error("Failed to load versions:", err);
    } finally {
      setLoading(false);
    }
  }

  // Metrics
  const totalVersions = versions.length;
  const activeVersions = versions.filter((v) => v.status === "active").length;
  const archivedVersions = versions.filter((v) => v.status === "archived").length;
  const totalQuestions = versions.reduce((sum, v) => sum + (v.questionCount || 0), 0);
  const latestUploadDate = versions.length > 0 && versions[0].uploadedAt
    ? new Date(versions[0].uploadedAt.seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "No Uploads Yet";

  const handleEditClick = (v: QuestionBankVersion) => {
    setEditingVersion(v);
    setEditName(v.versionName);
  };

  const handleSaveEdit = async () => {
    if (!editingVersion || !editName.trim()) return;
    setIsUpdating(true);
    try {
      await updateQuestionBankVersion(editingVersion.id, { versionName: editName.trim() });
      setEditingVersion(null);
      await loadData();
    } catch (err) {
      console.error("Error updating version:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleArchive = async (v: QuestionBankVersion) => {
    const isCurrentlyActive = v.status === "active";
    try {
      await archiveQuestionBankVersion(v.id, isCurrentlyActive);
      await loadData();
    } catch (err) {
      console.error("Error toggling archive:", err);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteVersionId) return;
    try {
      await deleteQuestionBankVersion(deleteVersionId);
      setDeleteVersionId(null);
      await loadData();
    } catch (err) {
      console.error("Error deleting version:", err);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link href="/teacher/questions">
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-black font-display text-slate-900 flex items-center gap-2">
              <Layers className="h-6 w-6 text-indigo-600" /> Question Bank Version Repository
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Version-controlled question banks with complete historical traceability
            </p>
          </div>
        </div>

        <Link href="/teacher/questions">
          <Button className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-1.5 shadow-sm">
            <Plus className="h-4 w-4" /> Upload New Version
          </Button>
        </Link>
      </div>

      {/* Dashboard Card Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center shadow-xs">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Total Versions</p>
          <p className="text-3xl font-black text-indigo-600 font-display mt-1">{totalVersions}</p>
          <p className="text-[10px] text-indigo-600 font-bold mt-1">Repository Size</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center shadow-xs">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Active Versions</p>
          <p className="text-3xl font-black text-emerald-600 font-display mt-1">{activeVersions}</p>
          <p className="text-[10px] text-emerald-600 font-bold mt-1">Ready for Exams</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center shadow-xs">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Archived Versions</p>
          <p className="text-3xl font-black text-slate-500 font-display mt-1">{archivedVersions}</p>
          <p className="text-[10px] text-slate-500 font-bold mt-1">Historical Archive</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center shadow-xs">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Latest Upload</p>
          <p className="text-sm font-black text-purple-600 font-display mt-2 truncate">{latestUploadDate}</p>
          <p className="text-[10px] text-purple-600 font-bold mt-1">Most Recent</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center shadow-xs">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Total Questions</p>
          <p className="text-3xl font-black text-amber-500 font-display mt-1">{totalQuestions}</p>
          <p className="text-[10px] text-amber-600 font-bold mt-1">Across All Versions</p>
        </Card>
      </div>

      {/* Version List */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-lg text-slate-900 font-display">All Uploaded Versions (Descending by Date)</h2>
          <Badge className="bg-indigo-50 text-indigo-700 font-extrabold text-xs">
            {versions.length} Version Records
          </Badge>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400 flex items-center justify-center gap-2 text-sm font-bold">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" /> Loading Question Bank Versions...
          </div>
        ) : versions.length === 0 ? (
          <div className="py-12 text-center border-2 border-dashed border-slate-200 rounded-2xl p-8 space-y-3">
            <FileSpreadsheet className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="font-extrabold text-slate-700 text-sm">No Question Bank Versions Found</p>
            <p className="text-xs text-slate-500">Every bulk upload automatically generates a new versioned entry here.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {versions.map((ver) => {
              const uploadDate = ver.uploadedAt
                ? new Date(ver.uploadedAt.seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
                : "Unknown";

              const isArchived = ver.status === "archived";

              return (
                <div
                  key={ver.id}
                  className={`p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isArchived ? "bg-canvas border-slate-200 opacity-60" : "bg-white border-slate-200 hover:border-indigo-300 shadow-2xs"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={isArchived ? "bg-slate-200 text-slate-700 font-extrabold text-xs" : "bg-indigo-600 text-white font-extrabold text-xs"}>
                        v{ver.versionNumber}
                      </Badge>
                      <h3 className="font-extrabold text-base text-slate-900 font-display">{ver.versionName}</h3>
                      <Badge className={isArchived ? "bg-amber-100 text-amber-800 text-[10px] font-bold" : "bg-emerald-100 text-emerald-800 text-[10px] font-bold"}>
                        {isArchived ? "Archived" : "Active"}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                      <span className="flex items-center gap-1 font-semibold text-indigo-700">
                        <FileSpreadsheet className="h-3.5 w-3.5" /> {ver.questionCount} Questions
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" /> {uploadDate}
                      </span>
                      <span className="flex items-center gap-1">
                        <User className="h-3.5 w-3.5 text-slate-400" /> {ver.uploaderName || "Teacher"}
                      </span>
                      <span className="font-mono text-slate-400">
                        {ver.board || "CBSE"} · Class {ver.grade || "6"} · {ver.subjectId || "Science"}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewVersion(ver)}
                      className="h-8 text-xs font-bold gap-1 rounded-xl"
                    >
                      <Eye className="h-3.5 w-3.5 text-indigo-600" /> Preview Qs
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEditClick(ver)}
                      className="h-8 text-xs font-bold gap-1 rounded-xl"
                    >
                      <Edit2 className="h-3.5 w-3.5 text-slate-600" /> Edit
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleToggleArchive(ver)}
                      className={`h-8 text-xs font-bold gap-1 rounded-xl ${
                        isArchived ? "text-emerald-700 border-emerald-300 hover:bg-emerald-50" : "text-slate-700 border-slate-300"
                      }`}
                    >
                      {isArchived ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" /> Restore
                        </>
                      ) : (
                        <>
                          <Archive className="h-3.5 w-3.5 text-amber-600" /> Archive
                        </>
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteVersionId(ver.id)}
                      className="h-8 w-8 text-rose-600 hover:bg-rose-50 rounded-xl"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Edit Version Name Modal */}
      <Dialog open={Boolean(editingVersion)} onOpenChange={() => setEditingVersion(null)}>
        <DialogContent className="rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle className="font-extrabold text-slate-900">Edit Question Bank Version</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Update the name of version {editingVersion?.versionNumber}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <label className="text-xs font-bold text-slate-700">Version Display Name</label>
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              aria-label="e.g. Version 1 – 10 July 2026" placeholder="e.g. Version 1 – 10 July 2026"
              className="h-11 rounded-2xl bg-white border-slate-200 text-sm font-bold"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditingVersion(null)} className="rounded-xl h-9 text-xs font-bold">
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={isUpdating} className="rounded-xl h-9 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">
              {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Version Questions Modal */}
      <Dialog open={Boolean(previewVersion)} onOpenChange={() => setPreviewVersion(null)}>
        <DialogContent className="rounded-3xl max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-extrabold text-slate-900 flex items-center gap-2">
              <Eye className="h-5 w-5 text-indigo-600" /> {previewVersion?.versionName} Questions
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Showing {previewVersion?.questionCount} questions in this version
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {allQuestions
              .filter((q) => (previewVersion?.questionIds || []).includes(q.id))
              .map((q, idx) => (
                <div key={q.id || idx} className="p-3 bg-canvas rounded-2xl border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-indigo-700">Q{idx + 1}.</span>
                    <div className="flex items-center gap-1.5">
                      {q.isAiGenerated && (
                        <Badge className="bg-purple-100 text-purple-700 border border-purple-200 text-[10px] font-black">
                          AI Generated
                        </Badge>
                      )}
                      <Badge className="bg-slate-200 text-slate-700 text-[10px]">Level {q.difficulty || 1}</Badge>
                    </div>
                  </div>
                  <p className="font-bold text-slate-900">{q.questionText}</p>
                </div>
              ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewVersion(null)} className="rounded-xl h-9 text-xs font-bold">
              Close Preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteVersionId)} onOpenChange={() => setDeleteVersionId(null)}>
        <DialogContent className="rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle className="font-extrabold text-rose-600 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" /> Confirm Version Deletion
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Are you sure you want to delete this Question Bank Version record? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteVersionId(null)} className="rounded-xl h-9 text-xs font-bold">
              Cancel
            </Button>
            <Button onClick={handleDeleteConfirm} className="rounded-xl h-9 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white">
              Delete Version
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
