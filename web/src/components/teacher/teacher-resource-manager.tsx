"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useAuthStore } from "@/stores/auth-store";
import {
  getAllStudyResources,
  getTeacherStudyResources,
  getAdminStudyResources,
  uploadStudyResource,
  deleteStudyResource,
  updateStudyResource,
} from "@/services/resources.service";
import { uploadFile } from "@/lib/storage";
import { CustomVideoPlayer } from "@/components/media/custom-video-player";
import { CustomAudioPlayer } from "@/components/media/custom-audio-player";
import { UniversalDocumentViewer } from "@/components/shared/universal-document-viewer";
import type { StudyResource, StudyResourceType } from "@/types";
import {
  Upload,
  FileText,
  FileSpreadsheet,
  Video,
  Music,
  Image as ImageIcon,
  Trash2,
  Pencil,
  Search,
  X,
  Eye,
  ExternalLink,
  Plus,
  CheckCircle,
  AlertCircle,
  Info,
  FileType,
  Globe,
  Loader2,
  Layers,
  Filter,
  Edit,
  Folder,
  FolderPlus,
  FolderUp,
} from "lucide-react";

const GRADE_OPTIONS = ["6", "7", "8", "9", "10", "11", "12"];

const RESOURCE_TYPES: { type: StudyResourceType; label: string; accept: string }[] = [
  { type: "video", label: "Video", accept: "video/*" },
  { type: "audio", label: "Audio", accept: "audio/*" },
  { type: "pdf", label: "PDF", accept: ".pdf" },
  { type: "image", label: "Image", accept: "image/*" },
  { type: "word", label: "Word", accept: ".doc,.docx" },
  { type: "text", label: "Text", accept: ".txt,.md" },
];

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // matches storage.rules

export function TeacherResourceManager() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<StudyResource | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string>("");
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  // Batch Upload / Folder Selection State
  const [uploadMode, setUploadMode] = useState<"single" | "batch">("single");
  const [batchFiles, setBatchFiles] = useState<{
    file: File;
    autoType: StudyResourceType;
    title: string;
    progress?: number;
    done?: boolean;
    error?: string;
  }[]>([]);

  const autoDetectType = (file: File): StudyResourceType => {
    const name = file.name.toLowerCase();
    const mime = file.type.toLowerCase();

    if (mime.startsWith("video/") || name.match(/\.(mp4|mov|webm|avi|mkv)$/)) return "video";
    if (mime.startsWith("audio/") || name.match(/\.(mp3|wav|m4a|aac|ogg)$/)) return "audio";
    if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
    if (mime.startsWith("image/") || name.match(/\.(png|jpg|jpeg|webp|gif|svg)$/)) return "image";
    if (name.match(/\.(docx|doc)$/) || mime.includes("word")) return "word";
    if (name.match(/\.(xlsx|xls|csv)$/) || mime.includes("excel")) return "excel";
    if (name.match(/\.(txt|md|json|log)$/) || mime.startsWith("text/")) return "text";
    return "pdf";
  };

  const handleBatchFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    const tooBig = picked.filter((f) => f.size > MAX_UPLOAD_BYTES).map((f) => f.name);
    const files = picked.filter((f) => f.size <= MAX_UPLOAD_BYTES);

    const parsed = files.map((file) => {
      const autoType = autoDetectType(file);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ");
      return { file, autoType, title: cleanTitle };
    });

    setBatchFiles(parsed);
    setUploadError(tooBig.length ? `Skipped (over 500 MB): ${tooBig.join(", ")}` : null);
  };

  const removeBatchFile = (indexToRemove: number) => {
    setBatchFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handlePublishBatch = async () => {
    if (batchFiles.length === 0) return;
    setIsProcessingFile(true);
    setUploadError(null);

    try {
      if (!user?.uid) throw new Error("Sign in again to upload.");
      for (let i = 0; i < batchFiles.length; i++) {
        const item = batchFiles[i];
        if (item.done) continue; // already published on an earlier try
        const safeName = item.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        // Storage rules only allow uploads into the uploader's own folder.
        const storagePath = `study_resources/${user.uid}/${Date.now()}_${safeName}`;

        const { promise } = uploadFile(storagePath, item.file, (pct) => {
          setBatchFiles((prev) =>
            prev.map((f, idx) => (idx === i ? { ...f, progress: Math.round(pct) } : f))
          );
        });
        const downloadUrl = await promise;

        await uploadStudyResource({
          title: item.title,
          description: `Uploaded via folder batch upload (${item.file.name})`,
          subjectName: formData.subjectName,
          grade: formData.grade,
          board: formData.board,
          section: formData.section,
          stream: formData.stream,
          resourceType: item.autoType,
          fileUrl: downloadUrl,
          storagePath,
          fileName: item.file.name,
          mimeType: item.file.type,
          fileSize: item.file.size,
          videoUrl: item.autoType === "video" ? downloadUrl : "",
          uploadedBy: user?.uid || "teacher-user",
          uploaderName: user?.name || "Teacher",
          institutionId: user?.schoolName || "",
        });

        setBatchFiles((prev) =>
          prev.map((f, idx) => (idx === i ? { ...f, done: true, progress: 100 } : f))
        );
      }

      queryClient.invalidateQueries({ queryKey: ["teacher-study-resources"] });
      queryClient.invalidateQueries({ queryKey: ["my-study-resources"] });
      setIsUploadOpen(false);
      resetForm();
    } catch (err: any) {
      setUploadError(err?.message || "Batch folder upload failed.");
    } finally {
      setIsProcessingFile(false);
    }
  };
  const [uploadProgressPct, setUploadProgressPct] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<string>("all");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewingResource, setViewingResource] = useState<StudyResource | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subjectName: "Science",
    grade: "6",
    board: "CBSE",
    section: "All",
    stream: "All",
    resourceType: "video" as StudyResourceType,
    fileUrl: "",
    fileName: "",
    videoUrl: "",
  });

  // Fetch Resources according to user role:
  // - Superadmin: All resources
  // - Admin: Institution resources
  // - Teacher: ONLY their own uploaded resources (uploadedBy === user.uid)
  const { data: resources = [], isLoading } = useQuery<StudyResource[]>({
    queryKey: ["teacher-study-resources", user?.uid, user?.role],
    queryFn: async () => {
      if (user?.role === "superadmin") {
        return await getAllStudyResources();
      }
      if (user?.role === "admin") {
        return await getAdminStudyResources(user.schoolName || user.uid);
      }
      if (user?.uid) {
        return await getTeacherStudyResources(user.uid);
      }
      return [];
    },
  });

  // Upload Mutation — Firebase Storage is MANDATORY
  const uploadMutation = useMutation({
    mutationFn: async () => {
      setUploadError(null);

      // Determine the final Firebase Storage HTTPS URL
      let finalFileUrl = formData.fileUrl;
      let storagePath = "";

      // If teacher selected a file, upload to Firebase Storage (mandatory)
      if (selectedFile) {
        if (selectedFile.size > MAX_UPLOAD_BYTES) throw new Error(`"${selectedFile.name}" is larger than 500 MB.`);
        setIsProcessingFile(true);
        setUploadProgressPct(0);

        const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        storagePath = `study_resources/${user?.uid}/${Date.now()}_${safeName}`;

        try {
          const { promise } = uploadFile(storagePath, selectedFile, (pct) => {
            setUploadProgressPct(Math.round(pct));
          });
          finalFileUrl = await promise;
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          throw new Error(`Firebase Storage upload failed: ${msg}. Check that you are signed in and try again.`);
        } finally {
          setIsProcessingFile(false);
          setUploadProgressPct(null);
        }
      }

      // If user pasted a direct URL (YouTube, MP4 link, etc.) — use it as-is
      if (!finalFileUrl && formData.videoUrl) {
        finalFileUrl = formData.videoUrl;
      }

      if (!finalFileUrl) {
        throw new Error("No file uploaded and no URL provided. Please attach a file or paste a media URL.");
      }

      if (editingResource) {
        await updateStudyResource(editingResource.id, {
          title: formData.title,
          description: formData.description,
          subjectName: formData.subjectName,
          grade: formData.grade,
          board: formData.board,
          section: formData.section,
          stream: formData.stream,
          resourceType: formData.resourceType,
          fileUrl: finalFileUrl,
          storagePath: storagePath || editingResource.storagePath,
          fileName: formData.fileName || editingResource.fileName,
          mimeType: selectedFile?.type || editingResource.mimeType,
          fileSize: selectedFile?.size || editingResource.fileSize,
          videoUrl: formData.videoUrl || (formData.resourceType === "video" ? finalFileUrl : (editingResource?.videoUrl || "")),
        }, user?.uid, user?.role);
      } else {
        await uploadStudyResource({
          title: formData.title,
          description: formData.description,
          subjectName: formData.subjectName,
          grade: formData.grade,
          board: formData.board,
          section: formData.section,
          stream: formData.stream,
          resourceType: formData.resourceType,
          fileUrl: finalFileUrl,
          storagePath,
          fileName: formData.fileName || `${formData.title.replace(/\s+/g, "_")}.${formData.resourceType}`,
          mimeType: selectedFile?.type || "",
          fileSize: selectedFile?.size || 0,
          videoUrl: formData.videoUrl || (formData.resourceType === "video" ? finalFileUrl : ""),
          uploadedBy: user?.uid || "teacher-user",
          uploaderName: user?.name || "Teacher",
          institutionId: user?.schoolName || "",
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-study-resources"] });
      queryClient.invalidateQueries({ queryKey: ["my-study-resources"] });
      setIsUploadOpen(false);
      resetForm();
    },
    onError: (err: Error) => {
      setUploadError(err.message || "Failed to publish resource.");
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteStudyResource(id, user?.uid, user?.role);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-study-resources"] });
      queryClient.invalidateQueries({ queryKey: ["my-study-resources"] });
      setDeletingId(null);
    },
  });

  const resetForm = () => {
    setEditingResource(null);
    setSelectedFile(null);
    setUploadMode("single");
    setBatchFiles([]);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl("");
    setUploadProgressPct(null);
    setUploadError(null);
    setFormData({
      title: "",
      description: "",
      subjectName: "Science",
      grade: "6",
      board: "CBSE",
      section: "All",
      stream: "All",
      resourceType: "video",
      fileUrl: "",
      fileName: "",
      videoUrl: "",
    });
  };

  const handleOpenEdit = (res: StudyResource) => {
    setEditingResource(res);
    setSelectedFile(null);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl("");
    setUploadProgressPct(null);
    setUploadError(null);
    setFormData({
      title: res.title,
      description: res.description || "",
      subjectName: res.subjectName || "Science",
      grade: res.grade,
      board: res.board || "CBSE",
      section: res.section || "All",
      stream: res.stream || "All",
      resourceType: res.resourceType,
      fileUrl: res.fileUrl,
      fileName: res.fileName,
      videoUrl: res.videoUrl || "",
    });
    setIsUploadOpen(true);
  };

  // File selection — only creates a temporary local preview, NO base64/blob stored in formData
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setUploadError(null);

    // Revoke previous preview URL
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);

    // Create temporary preview URL (only for the upload form UI, never saved to Firestore)
    const previewUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(previewUrl);

    setFormData((prev) => ({
      ...prev,
      fileName: file.name,
    }));
  };

  // Get current active file accept filter string
  const currentAcceptFilter = RESOURCE_TYPES.find((t) => t.type === formData.resourceType)?.accept || "*/*";

  // Filtered Resources
  const filteredResources = resources.filter((res) => {
    const matchesGrade = selectedGradeFilter === "all" || String(res.grade) === String(selectedGradeFilter);
    const matchesType = selectedTypeFilter === "all" || res.resourceType === selectedTypeFilter;
    const matchesSearch =
      !searchQuery ||
      res.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (res.subjectName && res.subjectName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesGrade && matchesType && matchesSearch;
  });

  const totalCount = resources.length;

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-black text-slate-900 tracking-tight flex items-center gap-3">
            <Layers className="h-8 w-8 text-indigo-600" />
            Class Study Resources (LMS)
          </h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Upload and stream videos, audios, PDFs, Word documents, and text files with in-browser viewing and anti-download protection.
          </p>
        </div>

        <Button
          onClick={() => {
            resetForm();
            setIsUploadOpen(true);
          }}
          className="h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-indigo-200 shrink-0"
        >
          <Plus className="h-5 w-5" /> Upload New Resource
        </Button>
      </div>

      {/* Class Filters */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" /> Class:
            </span>
            <button
              onClick={() => setSelectedGradeFilter("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap ${
                selectedGradeFilter === "all"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All Classes ({totalCount})
            </button>
            {GRADE_OPTIONS.map((g) => (
              <button
                key={g}
                onClick={() => setSelectedGradeFilter(g)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap ${
                  selectedGradeFilter === g
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Grade {g}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              aria-label="Search resources..." placeholder="Search resources..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs rounded-xl border-slate-200 bg-canvas"
            />
          </div>
        </div>
      </div>

      {/* Resources Table */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500 font-bold">Loading study resources...</div>
          ) : filteredResources.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Layers className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No Study Resources Found</p>
              <p className="text-xs text-slate-500">Upload learning materials for your students above.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredResources.map((res) => (
                <div key={res.id} className="p-5 flex items-center justify-between gap-4 hover:bg-canvas/60 transition-colors">
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    <div className="h-10 w-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold shrink-0">
                      {res.resourceType === "video" ? (
                        <Video className="h-5 w-5 text-purple-600" />
                      ) : res.resourceType === "audio" ? (
                        <Music className="h-5 w-5 text-amber-600" />
                      ) : res.resourceType === "excel" ? (
                        <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <FileText className="h-5 w-5 text-indigo-600" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">{res.title}</p>
                      <p className="text-xs text-slate-500 font-medium truncate">
                        Format: <span className="uppercase font-bold text-slate-700">{res.resourceType}</span> · Subject: {res.subjectName || "General"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="bg-canvas text-slate-700 border-slate-200 text-[10px] font-bold">
                      Grade {res.grade}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setViewingResource(res)}
                      className="h-8 px-3 text-xs font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 rounded-xl gap-1"
                    >
                      <Eye className="h-3.5 w-3.5" /> In-Browser Stream
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenEdit(res)}
                      className="h-8 w-8 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingId(res.id)}
                      className="h-8 w-8 text-rose-500 hover:bg-rose-50 rounded-xl"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upload / Edit Resource Modal */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-5 sm:p-6 max-w-lg w-[95vw] sm:w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
          <DialogHeader className="shrink-0 pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg sm:text-xl font-black font-display text-slate-900 flex items-center gap-2">
              <Upload className="h-5 w-5 text-indigo-600 shrink-0" />
              {editingResource ? "Edit Study Resource" : "Upload Class Study Resources"}
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              Upload single files or select an entire folder containing videos, PDFs, Word docs, images, etc.
            </DialogDescription>
          </DialogHeader>

          {!editingResource && (
            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl my-2 shrink-0">
              <button
                type="button"
                onClick={() => setUploadMode("single")}
                className={`py-2 px-3 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${
                  uploadMode === "single" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Single File / Link
              </button>
              <button
                type="button"
                onClick={() => setUploadMode("batch")}
                className={`py-2 px-3 text-xs font-extrabold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  uploadMode === "batch" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <FolderUp className="h-3.5 w-3.5" /> Select Folder / Multiple
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto py-2 space-y-4 pr-1">
            {uploadMode === "batch" && !editingResource ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Target Class *</Label>
                    <select
                      value={formData.grade}
                      onChange={(e) => setFormData((prev) => ({ ...prev, grade: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-slate-200 text-xs font-bold bg-canvas px-3"
                    >
                      {GRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>Class / Grade {g}</option>
                      ))}
                    </select>
                    <SectionPicker value={formData.section} onChange={(section) => setFormData((prev) => ({ ...prev, section }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Subject Name *</Label>
                    <Input
                      required
                      aria-label="e.g. Science" placeholder="e.g. Science"
                      value={formData.subjectName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, subjectName: e.target.value }))}
                      className="rounded-xl border-slate-200 text-xs h-10 font-medium"
                    />
                  </div>
                </div>

                <div className="p-4 bg-indigo-50/70 border border-indigo-100 rounded-2xl space-y-3">
                  <div>
                    <Label className="text-xs font-extrabold text-indigo-900 uppercase tracking-wider block mb-1">
                      Select Folder or Multiple Media Files
                    </Label>
                    <p className="text-[11px] text-slate-500 font-medium leading-normal">
                      Files will be auto-categorized into Videos, PDFs, Word docs, Audio, Images, and Text format tabs for students.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex items-center justify-center gap-2 h-10 px-3 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-xs font-bold cursor-pointer hover:bg-indigo-50 shadow-xs transition-colors">
                      <Folder className="h-4 w-4 text-indigo-600" />
                      <span>Select Folder</span>
                      <input
                        type="file"
                        multiple
                        // @ts-ignore
                        webkitdirectory=""
                        directory=""
                        onChange={handleBatchFileSelection}
                        className="hidden"
                      />
                    </label>

                    <label className="flex items-center justify-center gap-2 h-10 px-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer hover:bg-canvas shadow-xs transition-colors">
                      <Plus className="h-4 w-4 text-slate-500" />
                      <span>Select Multiple Files</span>
                      <input
                        type="file"
                        multiple
                        onChange={handleBatchFileSelection}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {batchFiles.length > 0 && (
                    <div className="mt-3 space-y-2 max-h-48 overflow-y-auto pr-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 border-b border-indigo-100 pb-1">
                        <span>Files Identified ({batchFiles.length})</span>
                        <span>Auto Format</span>
                      </div>
                      {batchFiles.map((item, idx) => (
                        <div key={idx} className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs hover:border-slate-300 transition-colors">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-slate-800 truncate text-[11px]">{item.file.name}</p>
                            <p className="text-[9px] text-slate-400 font-mono">{(item.file.size / (1024 * 1024)).toFixed(2)} MB</p>
                          </div>
                          <Badge variant="outline" className="bg-indigo-50 border-indigo-200 text-indigo-700 font-extrabold text-[9px] uppercase shrink-0">
                            {item.autoType}
                          </Badge>
                          {item.done ? (
                            <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                          ) : item.progress !== undefined ? (
                            <span className="text-[10px] font-bold text-indigo-600 shrink-0">{item.progress}%</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => removeBatchFile(idx)}
                              className="h-6 w-6 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                              title="Remove this file from batch upload"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {uploadError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>{uploadError}</span>
                  </div>
                )}
              </div>
            ) : (
              <form id="single-resource-form" onSubmit={(e) => { e.preventDefault(); uploadMutation.mutate(); }} className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Resource Title *</Label>
                  <Input
                    required
                    aria-label="e.g. Chapter 4 Video Lecture or Formulas Worksheet" placeholder="e.g. Chapter 4 Video Lecture or Formulas Worksheet"
                    value={formData.title}
                    onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                    className="rounded-xl border-slate-200 text-xs h-10 font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Target Class *</Label>
                    <select
                      value={formData.grade}
                      onChange={(e) => setFormData((prev) => ({ ...prev, grade: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-slate-200 text-xs font-bold bg-canvas px-3"
                    >
                      {GRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>Class / Grade {g}</option>
                      ))}
                    </select>
                    <SectionPicker value={formData.section} onChange={(section) => setFormData((prev) => ({ ...prev, section }))} />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Subject Name *</Label>
                    <Input
                      required
                      aria-label="e.g. Science, Mathematics" placeholder="e.g. Science, Mathematics"
                      value={formData.subjectName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, subjectName: e.target.value }))}
                      className="rounded-xl border-slate-200 text-xs h-10 font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Resource Format (Filter Enabled) *</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {RESOURCE_TYPES.map((t) => {
                      const isSelected = formData.resourceType === t.type;
                      return (
                        <button
                          key={t.type}
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev, resourceType: t.type }))}
                          className={`p-2.5 rounded-2xl border text-left flex items-center gap-2 transition-all ${
                            isSelected
                              ? "border-indigo-600 bg-indigo-50 text-indigo-900 font-extrabold"
                              : "border-slate-200 bg-canvas text-slate-600 font-medium hover:bg-slate-100"
                          }`}
                        >
                          <span className="text-xs truncate">{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Direct Media Link Option */}
                <div className="space-y-1 bg-canvas p-4 rounded-2xl border border-slate-200">
                  <div className="flex items-center justify-between mb-1">
                    <Label className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                      Paste Media / Video URL (YouTube, Vimeo, MP4 link)
                    </Label>
                    {formData.videoUrl && (formData.videoUrl.includes("youtube") || formData.videoUrl.includes("youtu.be")) && (
                      <Badge className="bg-red-600 text-white font-bold text-[10px] gap-1">
                        YouTube Link Detected
                      </Badge>
                    )}
                  </div>
                  <Input
                    aria-label="e.g. https://www.youtube.com/watch?v=... or https://example.com/lecture.mp4" placeholder="e.g. https://www.youtube.com/watch?v=... or https://example.com/lecture.mp4"
                    value={formData.videoUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        videoUrl: val,
                        fileUrl: val || prev.fileUrl,
                        fileName: prev.fileName || (val.includes("youtube") ? "YouTube Video Lecture" : "Web Video Link"),
                      }));
                    }}
                    className="rounded-xl border-slate-200 text-xs h-10 font-medium bg-white"
                  />
                  <p className="text-[11px] text-slate-500 font-medium leading-normal mt-1.5">
                    💡 <span className="font-bold text-slate-700">Embedding Tip:</span> You can paste standard YouTube links (<code className="bg-slate-200 px-1 py-0.5 rounded text-[10px]">youtube.com/watch?v=...</code>). ZeePrep will automatically transform it into an in-app player.
                  </p>
                </div>

                {/* Strictly Filtered File Input */}
                <div className="space-y-2 bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100">
                  <Label className="text-xs font-extrabold text-indigo-900 uppercase tracking-wider block">
                    Attach File ({formData.resourceType.toUpperCase()} Filter Active)
                  </Label>
                  <Input
                    type="file"
                    accept={currentAcceptFilter}
                    onChange={handleFileUpload}
                    className="h-10 rounded-xl bg-white border-indigo-200 text-xs cursor-pointer"
                  />
                  {isProcessingFile && (
                    <p className="text-[11px] font-bold text-indigo-600 animate-pulse">Processing file for universal playback...</p>
                  )}
                  {uploadProgressPct !== null && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold text-indigo-700">
                        <span>Uploading to Storage...</span>
                        <span>{uploadProgressPct}%</span>
                      </div>
                      <div className="w-full bg-indigo-200 h-2 rounded-full overflow-hidden">
                        <div style={{ width: `${uploadProgressPct}%` }} className="bg-indigo-600 h-full transition-all" />
                      </div>
                    </div>
                  )}
                  {formData.fileName && (
                    <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="h-3.5 w-3.5 text-emerald-600" /> Selected: {formData.fileName}
                    </p>
                  )}
                </div>

                {uploadError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>{uploadError}</span>
                  </div>
                )}
              </form>
            )}
          </div>

          <DialogFooter className="shrink-0 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsUploadOpen(false)} className="rounded-xl text-xs font-bold">
              Cancel
            </Button>
            {uploadMode === "batch" && !editingResource ? (
              <Button
                type="button"
                onClick={handlePublishBatch}
                disabled={batchFiles.length === 0 || isProcessingFile}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md gap-1.5"
              >
                {isProcessingFile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Uploading Folder Files...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" /> Publish All ({batchFiles.length}) Files
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="submit"
                form="single-resource-form"
                disabled={uploadMutation.isPending || isProcessingFile}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md"
              >
                {uploadMutation.isPending ? "Publishing Resource..." : editingResource ? "Update Resource" : "Publish Resource"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deletingId} onOpenChange={() => setDeletingId(null)}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold font-display text-rose-600">Confirm Deletion</DialogTitle>
            <DialogDescription className="text-slate-500 text-xs mt-1">
              Are you sure you want to remove this resource?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 mt-4">
            <Button variant="outline" onClick={() => setDeletingId(null)} className="rounded-xl text-xs font-bold">Cancel</Button>
            <Button onClick={() => deletingId && deleteMutation.mutate(deletingId)} disabled={deleteMutation.isPending} className="rounded-xl bg-rose-600 text-white font-bold text-xs">
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Universal In-Browser Anti-Download Viewer Modal */}
      {viewingResource && (
        <Dialog open={!!viewingResource} onOpenChange={() => setViewingResource(null)}>
          <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-4xl max-h-[92vh] overflow-y-auto">
            <DialogHeader className="border-b border-slate-100 pb-3">
              <DialogTitle className="text-lg font-black font-display text-slate-900 flex items-center justify-between">
                <span>{viewingResource.title}</span>
                <Badge className="bg-indigo-50 border-indigo-200 text-indigo-700 font-bold">
                  Grade {viewingResource.grade}
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-slate-500 text-xs">
                In-Browser Stream · Format: {viewingResource.resourceType.toUpperCase()} · Anti-Download Protected
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 select-none">
              {viewingResource.resourceType === "video" ? (
                <CustomVideoPlayer
                  src={viewingResource.videoUrl || viewingResource.fileUrl}
                  title={viewingResource.title}
                  resourceId={viewingResource.id}
                  grade={viewingResource.grade}
                />
              ) : viewingResource.resourceType === "audio" ? (
                <CustomAudioPlayer
                  src={viewingResource.fileUrl}
                  title={viewingResource.title}
                  resourceId={viewingResource.id}
                  grade={viewingResource.grade}
                />
              ) : viewingResource.resourceType === "image" ? (
                <div className="max-h-[65vh] w-full rounded-2xl overflow-hidden bg-slate-100 flex items-center justify-center p-2">
                  <img
                    src={viewingResource.fileUrl}
                    alt={viewingResource.title}
                    onContextMenu={(e) => e.preventDefault()}
                    className="max-h-[60vh] object-contain rounded-xl select-none"
                  />
                </div>
              ) : (
                <UniversalDocumentViewer
                  fileUrl={viewingResource.fileUrl}
                  title={viewingResource.title}
                  resourceType={viewingResource.resourceType}
                  fileName={viewingResource.fileName}
                />
              )}
            </div>

            <DialogFooter className="border-t border-slate-100 pt-3">
              <Button variant="outline" onClick={() => setViewingResource(null)} className="rounded-xl text-xs font-bold">
                Close Stream
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

const SECTION_OPTIONS = ["A", "B", "C", "D", "E"];

/** "All" or a list like "A, C": students of any listed section see the material. */
function SectionPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const list = value && value !== "All" ? value.split(",").map((s) => s.trim()).filter(Boolean) : [];
  const toggle = (sec: string) => {
    const next = list.includes(sec) ? list.filter((s) => s !== sec) : [...list, sec];
    onChange(next.length ? SECTION_OPTIONS.filter((s) => next.includes(s)).join(", ") : "All");
  };
  const chip = (on: boolean) =>
    `px-2.5 py-1 rounded-lg text-[11px] font-bold border ${on ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200"}`;
  return (
    <div className="flex flex-wrap gap-1.5 pt-1.5" role="group" aria-label="Sections">
      <button type="button" className={chip(list.length === 0)} aria-pressed={list.length === 0} onClick={() => onChange("All")}>
        All sections
      </button>
      {SECTION_OPTIONS.map((sec) => (
        <button key={sec} type="button" className={chip(list.includes(sec))} aria-pressed={list.includes(sec)} onClick={() => toggle(sec)}>
          Sec {sec}
        </button>
      ))}
    </div>
  );
}
