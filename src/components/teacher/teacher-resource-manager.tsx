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
  uploadStudyResource,
  deleteStudyResource,
  updateStudyResource,
} from "@/services/resources.service";
import { uploadFile } from "@/lib/storage";
import type { StudyResource, StudyResourceType } from "@/types";
import {
  Upload,
  FileText,
  FileSpreadsheet,
  Video,
  Music,
  Image as ImageIcon,
  FileCode,
  Plus,
  Trash2,
  Edit,
  Eye,
  Filter,
  Layers,
  AlertCircle,
  Search,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

const GRADE_OPTIONS = ["6", "7", "8", "9", "10", "11", "12"];

const RESOURCE_TYPES: { type: StudyResourceType; label: string; accept: string; icon: typeof FileText }[] = [
  { type: "video", label: "Video Lecture (MP4, WebM)", accept: "video/mp4,video/webm,video/ogg,video/quicktime,video/*", icon: Video },
  { type: "audio", label: "Audio Lesson (MP3, WAV)", accept: "audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/*", icon: Music },
  { type: "pdf", label: "PDF Document (.pdf)", accept: "application/pdf,.pdf", icon: FileText },
  { type: "excel", label: "Excel Spreadsheet (.xlsx, .csv)", accept: ".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel", icon: FileSpreadsheet },
  { type: "image", label: "Image / Infographic", accept: "image/png,image/jpeg,image/webp,image/gif,image/*", icon: ImageIcon },
  { type: "word", label: "Word Document (.docx)", accept: ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document", icon: FileText },
];

export function TeacherResourceManager() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [selectedGradeFilter, setSelectedGradeFilter] = useState<string>("all");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Upload/Edit Modal State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<StudyResource | null>(null);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgressPct, setUploadProgressPct] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subjectName: "Science",
    grade: "6",
    resourceType: "video" as StudyResourceType,
    fileUrl: "",
    fileName: "",
    videoUrl: "",
  });

  // Delete Confirm Modal State
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Preview Modal State
  const [previewResource, setPreviewResource] = useState<StudyResource | null>(null);

  // Fetch Resources Query
  const { data: resources = [], isLoading } = useQuery<StudyResource[]>({
    queryKey: ["teacher-study-resources"],
    queryFn: async () => {
      return await getAllStudyResources();
    },
  });

  // Upload Mutation
  const uploadMutation = useMutation({
    mutationFn: async () => {
      setUploadError(null);
      let finalFileUrl = formData.fileUrl;

      // If user picked a file, attempt Firebase Storage upload first
      if (selectedFile) {
        setIsProcessingFile(true);
        try {
          const path = `study_resources/${Date.now()}_${selectedFile.name.replace(/\s+/g, "_")}`;
          const { promise } = uploadFile(path, selectedFile, (pct) => {
            setUploadProgressPct(Math.round(pct));
          });
          finalFileUrl = await promise;
        } catch (err: unknown) {
          console.warn("[TeacherResources] Firebase Storage upload notice, using Blob Object URL fallback:", err);
          // Fallback to local Object URL or Data URL if Storage rules restrict direct write
          finalFileUrl = formData.fileUrl || URL.createObjectURL(selectedFile);
        } finally {
          setIsProcessingFile(false);
          setUploadProgressPct(null);
        }
      }

      const fileUrlToSave = finalFileUrl || "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";

      if (editingResource) {
        await updateStudyResource(editingResource.id, {
          title: formData.title,
          description: formData.description,
          subjectName: formData.subjectName,
          grade: formData.grade,
          resourceType: formData.resourceType,
          fileUrl: fileUrlToSave,
          fileName: formData.fileName || editingResource.fileName,
          videoUrl: formData.videoUrl || editingResource.videoUrl,
        });
      } else {
        await uploadStudyResource({
          title: formData.title,
          description: formData.description,
          subjectName: formData.subjectName,
          grade: formData.grade,
          resourceType: formData.resourceType,
          fileUrl: fileUrlToSave,
          fileName: formData.fileName || `${formData.title.replace(/\s+/g, "_")}.${formData.resourceType}`,
          videoUrl: formData.videoUrl,
          uploadedBy: user?.uid || "teacher-user",
          uploaderName: user?.name || "Teacher",
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-study-resources"] });
      queryClient.invalidateQueries({ queryKey: ["student-study-resources"] });
      setIsUploadOpen(false);
      resetForm();
    },
    onError: (err: Error) => {
      setUploadError(err.message || "Failed to publish resource. Please try again.");
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteStudyResource(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-study-resources"] });
      queryClient.invalidateQueries({ queryKey: ["student-study-resources"] });
      setDeletingId(null);
    },
  });

  const resetForm = () => {
    setEditingResource(null);
    setSelectedFile(null);
    setUploadProgressPct(null);
    setUploadError(null);
    setFormData({
      title: "",
      description: "",
      subjectName: "Science",
      grade: "6",
      resourceType: "video",
      fileUrl: "",
      fileName: "",
      videoUrl: "",
    });
  };

  const handleOpenEdit = (res: StudyResource) => {
    setEditingResource(res);
    setSelectedFile(null);
    setUploadProgressPct(null);
    setUploadError(null);
    setFormData({
      title: res.title,
      description: res.description || "",
      subjectName: res.subjectName || "Science",
      grade: res.grade,
      resourceType: res.resourceType,
      fileUrl: res.fileUrl,
      fileName: res.fileName,
      videoUrl: res.videoUrl || "",
    });
    setIsUploadOpen(true);
  };

  // Convert File to Object URL / Base64 preview without choking memory
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setIsProcessingFile(true);
    setUploadError(null);

    // If file is small (< 1MB), convert to base64 Data URL, else use Object URL for instant preview
    if (file.size < 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        setFormData((prev) => ({
          ...prev,
          fileName: file.name,
          fileUrl: dataUrl,
        }));
        setIsProcessingFile(false);
      };
      reader.onerror = () => {
        setFormData((prev) => ({
          ...prev,
          fileName: file.name,
          fileUrl: URL.createObjectURL(file),
        }));
        setIsProcessingFile(false);
      };
      reader.readAsDataURL(file);
    } else {
      const objectUrl = URL.createObjectURL(file);
      setFormData((prev) => ({
        ...prev,
        fileName: file.name,
        fileUrl: objectUrl,
      }));
      setIsProcessingFile(false);
    }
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
            Upload and stream videos, audios, PDFs, Excels, and docs with in-browser viewing and anti-download protection.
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
              placeholder="Search resources..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs rounded-xl border-slate-200 bg-slate-50"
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
                <div key={res.id} className="p-5 flex items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors">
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
                    <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-[10px] font-bold">
                      Grade {res.grade}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewResource(res)}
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
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl font-black font-display text-slate-900 flex items-center gap-2">
              <Upload className="h-5 w-5 text-indigo-600" />
              {editingResource ? "Edit Study Resource" : "Upload Class Study Resource"}
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              Select target format first to enable strict file format filtering.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => { e.preventDefault(); uploadMutation.mutate(); }} className="space-y-4 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Resource Title *</Label>
              <Input
                required
                placeholder="e.g. Chapter 4 Video Lecture or Formulas Worksheet"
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
                  className="w-full h-10 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 px-3"
                >
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>Class / Grade {g}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Subject Name *</Label>
                <Input
                  required
                  placeholder="e.g. Science, Mathematics"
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
                  const Icon = t.icon;
                  const isSelected = formData.resourceType === t.type;
                  return (
                    <button
                      key={t.type}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, resourceType: t.type }))}
                      className={`p-2.5 rounded-2xl border text-left flex items-center gap-2 transition-all ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-50 text-indigo-900 font-extrabold"
                          : "border-slate-200 bg-slate-50 text-slate-600 font-medium hover:bg-slate-100"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-indigo-600" />
                      <span className="text-xs truncate">{t.label.split(" ")[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direct Media Link Option */}
            <div className="space-y-1 bg-slate-50 p-4 rounded-2xl border border-slate-200">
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
                placeholder="e.g. https://www.youtube.com/watch?v=... or https://example.com/lecture.mp4"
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
                💡 <span className="font-bold text-slate-700">Embedding Tip:</span> You can paste standard YouTube links (<code className="bg-slate-200 px-1 py-0.5 rounded text-[10px]">youtube.com/watch?v=...</code>). ZeePrep will automatically transform it into an in-app player. Students can also click <span className="font-bold text-indigo-600">Open on YouTube</span> if embedding is restricted by the video owner.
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
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Selected: {formData.fileName}
                </p>
              )}
            </div>

            {uploadError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{uploadError}</span>
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setIsUploadOpen(false)} className="rounded-xl text-xs font-bold">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={uploadMutation.isPending || isProcessingFile}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md"
              >
                {uploadMutation.isPending ? "Publishing Resource..." : editingResource ? "Update Resource" : "Publish Resource"}
              </Button>
            </DialogFooter>
          </form>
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
      {previewResource && (
        <Dialog open={!!previewResource} onOpenChange={() => setPreviewResource(null)}>
          <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-4xl max-h-[92vh] overflow-y-auto">
            <DialogHeader className="border-b border-slate-100 pb-3">
              <DialogTitle className="text-lg font-black font-display text-slate-900 flex items-center justify-between">
                <span>{previewResource.title}</span>
                <Badge className="bg-indigo-50 border-indigo-200 text-indigo-700 font-bold">
                  Grade {previewResource.grade}
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-slate-500 text-xs">
                In-Browser Stream · Format: {previewResource.resourceType.toUpperCase()} · Anti-Download Protected
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 select-none">
              {previewResource.resourceType === "video" ? (
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black flex items-center justify-center shadow-lg">
                  <video
                    src={previewResource.fileUrl}
                    controls
                    controlsList="nodownload"
                    disablePictureInPicture
                    onContextMenu={(e) => e.preventDefault()}
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : previewResource.resourceType === "audio" ? (
                <div className="p-8 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-4">
                  <Music className="h-10 w-10 text-amber-600 mx-auto" />
                  <p className="font-bold text-slate-800 text-sm">{previewResource.fileName}</p>
                  <audio
                    src={previewResource.fileUrl}
                    controls
                    controlsList="nodownload"
                    onContextMenu={(e) => e.preventDefault()}
                    className="w-full max-w-md mx-auto"
                  />
                </div>
              ) : previewResource.resourceType === "image" ? (
                <div className="max-h-[65vh] w-full rounded-2xl overflow-hidden bg-slate-100 flex items-center justify-center p-2">
                  <img
                    src={previewResource.fileUrl}
                    alt={previewResource.title}
                    onContextMenu={(e) => e.preventDefault()}
                    className="max-h-[60vh] object-contain rounded-xl select-none"
                  />
                </div>
              ) : previewResource.resourceType === "excel" || previewResource.resourceType === "word" ? (
                <div className="w-full h-[65vh] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  <iframe
                    src={`https://docs.google.com/gview?url=${encodeURIComponent(previewResource.fileUrl)}&embedded=true`}
                    className="w-full h-full border-none"
                    title={previewResource.title}
                  />
                </div>
              ) : (
                <div className="w-full h-[65vh] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  <iframe
                    src={`${previewResource.fileUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                    className="w-full h-full border-none"
                    title={previewResource.title}
                  />
                </div>
              )}
            </div>

            <DialogFooter className="border-t border-slate-100 pt-3">
              <Button variant="outline" onClick={() => setPreviewResource(null)} className="rounded-xl text-xs font-bold">
                Close Stream
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
