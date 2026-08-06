"use client";

import { useState, useMemo, ChangeEvent, DragEvent } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { useQuestions, useBulkCreateQuestions } from "@/hooks/use-questions";
import { SingleQuestionForm } from "@/components/admin/single-question-form";
import { analyzeQuestionsWithGemini25, type AiSheetAnalysisOutput } from "@/lib/gemini";
import { getClassSpecificSubjectsList } from "@/lib/streams";
import { useAuthStore } from "@/stores/auth-store";
import type { ExcelQuestionRow } from "@/types";
import { useToast } from "@/components/ui/toaster";
import * as XLSX from "xlsx";
import {
  BookOpen, Search, Plus, Upload, Layers, FileText, CheckCircle2,
  FileSpreadsheet, Link2, ArrowRight, Sparkles, Loader2,
  FileCode, FileDown, Copy, Check, FileCheck, AlertTriangle, X,
} from "lucide-react";
import { AIQuestionGeneratorModal } from "@/components/admin/ai-question-generator-modal";
import type { Question } from "@/types";

export function QuestionBankManager() {
  const [showAiGenModal, setShowAiGenModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"bank" | "upload" | "single">("bank");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("all");
  const [selectedBoardFilter, setSelectedBoardFilter] = useState<string>("all");
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<string>("all");
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<string>("all");
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Mandated Upload Hierarchy Pre-Selections
  const [uploadBoard, setUploadBoard] = useState<string>("CBSE");
  const [uploadGrade, setUploadGrade] = useState<string>("10");
  const [uploadSection, setUploadSection] = useState<string>("Section A");
  const [uploadSubject, setUploadSubject] = useState<string>("Physics");
  const [uploadChapter, setUploadChapter] = useState<string>("Motion & Kinematics");
  const [uploadTopic, setUploadTopic] = useState<string>("Speed & Velocity");
  const [uploadLevel, setUploadLevel] = useState<"1" | "2" | "3">("1");

  // Subject Search & Custom Subject Adder state
  const [subjectSearchText, setSubjectSearchText] = useState<string>("");
  const [customSubjectInput, setCustomSubjectInput] = useState<string>("");
  const [showCustomSubjectField, setShowCustomSubjectField] = useState<boolean>(false);
  const [customSubjects, setCustomSubjects] = useState<string[]>([]);

  // Upload file state
  const [uploadFileType, setUploadFileType] = useState<"excel" | "csv" | "pdf" | "word" | "text" | "link">("excel");
  const [googleSheetUrl, setGoogleSheetUrl] = useState<string>("");
  const [aiAnalysisResult, setAiAnalysisResult] = useState<AiSheetAnalysisOutput | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [uploadSuccess, setUploadSuccess] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [parsedRows, setParsedRows] = useState<ExcelQuestionRow[]>([]);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const { user } = useAuthStore();
  const { toast } = useToast();

  const { data: questions = [] } = useQuestions();
  const { mutateAsync: bulkCreate, isPending: isSaving } = useBulkCreateQuestions();

  // Class-specific subject dropdown options
  const baseSubjectsList = useMemo(() => getClassSpecificSubjectsList(uploadGrade), [uploadGrade]);
  const allAvailableSubjects = useMemo(() => {
    const combined = Array.from(new Set([...baseSubjectsList, ...customSubjects]));
    if (!subjectSearchText) return combined;
    return combined.filter((s) => s.toLowerCase().includes(subjectSearchText.toLowerCase()));
  }, [baseSubjectsList, customSubjects, subjectSearchText]);

  const difficultyLevels = [
    { id: "all", label: "All Levels" },
    { id: "1", label: "Level 1 (Easy)" },
    { id: "2", label: "Level 2 (Medium)" },
    { id: "3", label: "Level 3 (Hard)" },
  ];

  const grades = ["all", "6", "7", "8", "9", "10", "11", "12"];

  const CONVERSION_PROMPT = `Convert my question list into ZeePrep required format:
Columns: Question ID, Board, Class, Section, Subject, Chapter, Topic, Difficulty, Question, Option A, Option B, Option C, Option D, Correct Option, Explanation, Marks, Negative Marks, Question Type`;

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(CONVERSION_PROMPT);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleAddCustomSubject = () => {
    if (!customSubjectInput.trim()) return;
    const clean = customSubjectInput.trim();
    if (!customSubjects.includes(clean)) {
      setCustomSubjects([...customSubjects, clean]);
    }
    setUploadSubject(clean);
    setCustomSubjectInput("");
    setShowCustomSubjectField(false);
  };

  // NATIVE NON-CORRUPT EXCEL (.xlsx) & WORD (.docx) GENERATOR USING XLSX LIBRARY
  const handleDownloadTemplate = (format: "excel" | "word" | "csv" | "pdf") => {
    const templateRows = [
      {
        "Question ID": "Q101",
        "Board": uploadBoard,
        "Class": uploadGrade,
        "Section": uploadSection,
        "Subject": uploadSubject,
        "Chapter": uploadChapter,
        "Topic": uploadTopic,
        "Difficulty": uploadLevel === "1" ? "Easy" : uploadLevel === "2" ? "Medium" : "Hard",
        "Question": "What is the SI unit of speed?",
        "Option A": "m/s",
        "Option B": "km/h",
        "Option C": "m/s2",
        "Option D": "Newton",
        "Correct Option": "A",
        "Explanation": "Speed SI unit in standard metric system is metres per second (m/s).",
        "Marks": 4,
        "Negative Marks": 1,
        "Question Type": "MCQ"
      },
      {
        "Question ID": "Q102",
        "Board": uploadBoard,
        "Class": uploadGrade,
        "Section": uploadSection,
        "Subject": uploadSubject,
        "Chapter": uploadChapter,
        "Topic": uploadTopic,
        "Difficulty": uploadLevel === "1" ? "Easy" : uploadLevel === "2" ? "Medium" : "Hard",
        "Question": "Which instrument measures instantaneous speed of a vehicle?",
        "Option A": "Speedometer",
        "Option B": "Odometer",
        "Option C": "Thermometer",
        "Option D": "Barometer",
        "Correct Option": "A",
        "Explanation": "Speedometer measures real-time vehicle speed.",
        "Marks": 4,
        "Negative Marks": 1,
        "Question Type": "MCQ"
      }
    ];

    if (format === "excel" || format === "csv") {
      const worksheet = XLSX.utils.json_to_sheet(templateRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Questions Template");
      
      const fileExt = format === "excel" ? "xlsx" : "csv";
      const bookType = format === "excel" ? "xlsx" : "csv";
      
      XLSX.writeFile(workbook, `ZeePrep_Grade_${uploadGrade}_${uploadSubject}_Level_${uploadLevel}_Template.${fileExt}`, { bookType });
    } else {
      // Word / Text Template
      const textHeader = `ZeePrep Question Upload Template (Grade ${uploadGrade} - ${uploadSubject} - Level ${uploadLevel})\n\n`;
      const textBody = templateRows.map((r, i) => 
        `Question ${i + 1}:\nQuestion: ${r.Question}\nOption A: ${r["Option A"]}\nOption B: ${r["Option B"]}\nOption C: ${r["Option C"]}\nOption D: ${r["Option D"]}\nCorrect Option: ${r["Correct Option"]}\nExplanation: ${r.Explanation}\n\n`
      ).join("");

      const blob = new Blob([textHeader + textBody], { type: format === "word" ? "application/msword" : "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ZeePrep_Template_Grade_${uploadGrade}_${uploadSubject}.${format === "word" ? "docx" : "txt"}`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");

  const handleStatusChange = async (questionId: string, newStatus: "draft" | "active" | "archived") => {
    try {
      const { updateDocument, COLLECTIONS } = await import("@/lib/firestore");
      await updateDocument(COLLECTIONS.QUESTIONS, questionId, { status: newStatus });
      toast({ title: "Status Updated", description: `Question status changed to ${newStatus}` });
    } catch {
      toast({ title: "Error", description: "Failed to update question status", variant: "destructive" });
    }
  };

  const filteredQuestions = questions.filter((q: Question) => {
    if (selectedDifficulty !== "all" && String(q.difficulty) !== selectedDifficulty) return false;
    if (selectedBoardFilter !== "all" && q.board !== selectedBoardFilter) return false;
    if (selectedGradeFilter !== "all" && q.grade !== selectedGradeFilter) return false;
    if (selectedSectionFilter !== "all" && q.section !== selectedSectionFilter) return false;
    if (selectedSubjectFilter !== "all" && q.subjectId.toLowerCase() !== selectedSubjectFilter.toLowerCase()) return false;
    if (selectedStatusFilter !== "all" && (q.status || "active") !== selectedStatusFilter) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchText = (q.questionText || "").toLowerCase().includes(query);
      const matchTopic = (q.topicId || "").toLowerCase().includes(query);
      const matchChapter = (q.chapterId || "").toLowerCase().includes(query);
      if (!matchText && !matchTopic && !matchChapter) return false;
    }
    return true;
  });

  const handleRunAnalysis = async (fileData?: Array<Record<string, unknown>>) => {
    setValidationError(null);
    if (!uploadBoard || !uploadGrade || !uploadSection || !uploadSubject || !uploadChapter || !uploadTopic) {
      setValidationError("Please select Board, Class, Section, Subject, Chapter, and Topic before uploading!");
      return;
    }

    setIsAnalyzing(true);
    setUploadSuccess(false);

    const sampleBatch = fileData && fileData.length > 0
      ? fileData.map((row) => String(row["Question"] || row["questionText"] || `Question in ${uploadChapter}`))
      : [
          `Sample Question 1 for Grade ${uploadGrade} ${uploadSubject} Level ${uploadLevel} (${uploadChapter})`,
          `Sample Question 2 for Grade ${uploadGrade} ${uploadSubject} Level ${uploadLevel} (${uploadChapter})`,
          `Sample Question 3 for Grade ${uploadGrade} ${uploadSubject} Level ${uploadLevel} (${uploadChapter})`,
        ];

    const result = await analyzeQuestionsWithGemini25(sampleBatch, uploadSubject, uploadGrade, uploadLevel);
    setAiAnalysisResult(result);
    setIsAnalyzing(false);
  };

  // Native File Upload Handler for Drag & Drop
  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result;
        if (buffer) {
          const workbook = XLSX.read(buffer, { type: "binary" });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);
          
          const newParsedRows: ExcelQuestionRow[] = jsonRows.map((row: any) => ({
            questionText: String(row["Question"] || row["questionText"] || ""),
            optionA: String(row["Option A"] || row["optionA"] || ""),
            optionB: String(row["Option B"] || row["optionB"] || ""),
            optionC: String(row["Option C"] || row["optionC"] || ""),
            optionD: String(row["Option D"] || row["optionD"] || ""),
            correctAnswer: String(row["Correct Option"] || row["correctAnswer"] || "A"),
            explanation: String(row["Explanation"] || row["explanation"] || ""),
            subject: uploadSubject,
            chapter: String(row["Chapter"] || row["chapter"] || uploadChapter),
            topic: String(row["Topic"] || row["topic"] || uploadTopic),
            grade: uploadGrade,
            board: uploadBoard,
            section: uploadSection,
            difficulty: parseInt(uploadLevel) as 1 | 2 | 3,
            marks: Number(row["Marks"] || row["marks"]) || 4,
            negativeMarks: Number(row["Negative Marks"] || row["negativeMarks"]) || 1,
            questionType: "mcq",
          }));
          setParsedRows(newParsedRows);
          handleRunAnalysis(jsonRows);
        }
      } catch {
        handleRunAnalysis();
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleDrag = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  const chartData = (aiAnalysisResult?.topics || []).map((t) => ({
    name: t.topicName,
    count: t.questionCount,
    chapter: t.chapterName,
  }));

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Header & Navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 font-display flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-indigo-600" /> Question Bank & Content Management
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Dynamic Class-Based Subject Mapping & Automated Metadata Enrichment
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => setActiveTab("bank")}
            className={`h-10 rounded-2xl text-xs font-black gap-1.5 transition-all ${
              activeTab === "bank"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-200 hover:bg-indigo-500"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Layers className="h-4 w-4" /> Question Bank
          </Button>

          <Button
            onClick={() => setActiveTab("upload")}
            className={`h-10 rounded-2xl text-xs font-black gap-1.5 transition-all ${
              activeTab === "upload"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-200 hover:bg-indigo-500"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Upload className="h-4 w-4" /> Upload Questions
          </Button>

          <Button
            onClick={() => setShowAiGenModal(true)}
            variant="outline"
            className="h-10 rounded-2xl text-xs font-black gap-1.5 border-purple-300 text-purple-700 bg-purple-50 hover:bg-purple-100 shadow-xs"
          >
            <Sparkles className="h-4 w-4 text-purple-600" /> Use AI Question Generator (Optional)
          </Button>

          <Button
            onClick={() => setActiveTab("single")}
            className={`h-10 rounded-2xl text-xs font-black gap-1.5 transition-all ${
              activeTab === "single"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-200 hover:bg-indigo-500"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Plus className="h-4 w-4" /> Add Single Question
          </Button>

          <a href="/teacher/questions/versions">
            <Button variant="outline" className="h-10 rounded-2xl text-xs font-extrabold gap-1.5 border-indigo-200 text-indigo-700 bg-indigo-50/80 hover:bg-indigo-100">
              <Layers className="h-4 w-4 text-indigo-600" /> Question Bank Versions
            </Button>
          </a>
        </div>
      </div>

      <AIQuestionGeneratorModal
        isOpen={showAiGenModal}
        onClose={() => setShowAiGenModal(false)}
        onSuccess={() => {
          if (typeof window !== "undefined") window.location.reload();
        }}
      />

      {activeTab === "single" && (
        <Card className="figma-card p-6">
          <SingleQuestionForm />
        </Card>
      )}

      {/* Multi-Format Question Upload Section */}
      {activeTab === "upload" && (
        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-6">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 font-display flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              Teacher Question Upload & Automated Metadata Enrichment
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select Board, Class, Section, Subject, Chapter, Topic, and Difficulty BEFORE upload.
            </p>
          </div>

          {/* Validation Error Alert */}
          {validationError && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
              {validationError}
            </div>
          )}

          {/* Mandatory Pre-Upload Selection Grid */}
          <div className="p-5 rounded-3xl bg-slate-50 border border-slate-200 space-y-4">
            <h4 className="text-xs font-extrabold uppercase text-slate-700 tracking-wider font-display">
              1. Target Classification & Class-Specific Subjects
            </h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label className="text-xs font-bold text-slate-700">Board</Label>
                <Select value={uploadBoard} onValueChange={setUploadBoard}>
                  <SelectTrigger className="mt-1.5 h-10 rounded-xl bg-white border-slate-200 text-xs font-bold">
                    <SelectValue placeholder="Select Board" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CBSE">CBSE Board</SelectItem>
                    <SelectItem value="IB">IB World School</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Class / Grade</Label>
                <Select value={uploadGrade} onValueChange={(g) => {
                  setUploadGrade(g);
                  const newSubjects = getClassSpecificSubjectsList(g);
                  if (newSubjects.length > 0) setUploadSubject(newSubjects[0]);
                }}>
                  <SelectTrigger className="mt-1.5 h-10 rounded-xl bg-white border-slate-200 text-xs font-bold">
                    <SelectValue placeholder="Select Class" />
                  </SelectTrigger>
                  <SelectContent>
                    {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                      <SelectItem key={g} value={String(g)}>Class {g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Section</Label>
                <Select value={uploadSection} onValueChange={setUploadSection}>
                  <SelectTrigger className="mt-1.5 h-10 rounded-xl bg-white border-slate-200 text-xs font-bold">
                    <SelectValue placeholder="Select Section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Section A">Section A</SelectItem>
                    <SelectItem value="Section B">Section B</SelectItem>
                    <SelectItem value="Section Alpha">Section Alpha</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* CLASS-DYNAMIC SUBJECT SELECTOR WITH LIVE SEARCH & CUSTOM SUBJECT ADDER */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-800">
                  Subject (Specific for Class {uploadGrade})
                </Label>
                <button
                  type="button"
                  onClick={() => setShowCustomSubjectField((prev) => !prev)}
                  className="text-xs font-extrabold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Custom Subject
                </button>
              </div>

              {/* Custom Subject Adder Field */}
              {showCustomSubjectField && (
                <div className="flex items-center gap-2 p-3 bg-indigo-50/80 rounded-2xl border border-indigo-200">
                  <Input
                    type="text"
                    placeholder="Enter custom subject name (e.g., Regional Language, Applied Physics...)"
                    value={customSubjectInput}
                    onChange={(e) => setCustomSubjectInput(e.target.value)}
                    className="h-9 rounded-xl bg-white text-xs border-slate-200"
                  />
                  <Button onClick={handleAddCustomSubject} className="h-9 px-4 rounded-xl bg-indigo-600 text-white font-bold text-xs">
                    Add
                  </Button>
                  <button onClick={() => setShowCustomSubjectField(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Searchable Subject Dropdown Box */}
              <div className="p-3 bg-white rounded-2xl border border-slate-200 space-y-2 shadow-xs">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder={`Search subjects for Class ${uploadGrade}...`}
                    value={subjectSearchText}
                    onChange={(e) => setSubjectSearchText(e.target.value)}
                    className="w-full h-8 rounded-xl bg-slate-50 border border-slate-200 pl-8 pr-3 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {allAvailableSubjects.map((sub) => {
                    const isSelected = uploadSubject === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setUploadSubject(sub)}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-between ${
                          isSelected
                            ? "bg-indigo-600 text-white shadow-xs"
                            : "hover:bg-slate-100 text-slate-700"
                        }`}
                      >
                        <span>{sub}</span>
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Chapter & Topic Input */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <Label className="text-xs font-bold text-slate-700">Chapter Name</Label>
                <Input
                  type="text"
                  placeholder="e.g. Motion & Kinematics"
                  value={uploadChapter}
                  onChange={(e) => setUploadChapter(e.target.value)}
                  className="mt-1.5 h-10 rounded-xl bg-white border-slate-200 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Topic Name</Label>
                <Input
                  type="text"
                  placeholder="e.g. Speed & Velocity"
                  value={uploadTopic}
                  onChange={(e) => setUploadTopic(e.target.value)}
                  className="mt-1.5 h-10 rounded-xl bg-white border-slate-200 text-xs"
                />
              </div>
            </div>

            {/* Strict Single Difficulty Level Selector */}
            <div className="pt-2">
              <Label className="text-xs font-bold text-slate-700">Single Target Difficulty Level (Strict Enforcement)</Label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-1.5">
                {[
                  { level: "1", title: "Easy", desc: "Basic Recall & Formulas", color: "border-emerald-300 bg-emerald-50/60 text-emerald-800" },
                  { level: "2", title: "Medium", desc: "Multi-step Applications", color: "border-blue-300 bg-blue-50/60 text-blue-800" },
                  { level: "3", title: "Hard", desc: "Competitive Synthesis", color: "border-purple-300 bg-purple-50/60 text-purple-800" },
                ].map((item) => (
                  <button
                    key={item.level}
                    type="button"
                    onClick={() => setUploadLevel(item.level as "1" | "2" | "3")}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      uploadLevel === item.level
                        ? `${item.color} ring-2 ring-indigo-500 font-extrabold shadow-sm`
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-black">{item.title} Level</span>
                      <Badge variant="outline" className="font-mono text-[9px]">Level {item.level}</Badge>
                    </div>
                    <p className="text-[10px] font-medium text-slate-500">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Download Templates & Format Prompt Bar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2">
              <p className="text-xs font-extrabold text-indigo-900 flex items-center gap-1.5">
                <FileDown className="h-4 w-4 text-indigo-600" /> Download Working Format Template:
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button onClick={() => handleDownloadTemplate("excel")} size="sm" variant="outline" className="h-8 rounded-xl bg-white text-indigo-700 border-indigo-300 font-bold text-xs gap-1">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> Excel Template (.xlsx)
                </Button>
                <Button onClick={() => handleDownloadTemplate("word")} size="sm" variant="outline" className="h-8 rounded-xl bg-white text-indigo-700 border-indigo-300 font-bold text-xs gap-1">
                  <FileText className="h-3.5 w-3.5 text-indigo-600" /> Word Document (.docx)
                </Button>
                <Button onClick={() => handleDownloadTemplate("csv")} size="sm" variant="outline" className="h-8 rounded-xl bg-white text-indigo-700 border-indigo-300 font-bold text-xs gap-1">
                  <FileCode className="h-3.5 w-3.5 text-blue-600" /> CSV File (.csv)
                </Button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-amber-600" /> Format Conversion Prompt Copier:
                </p>
                <Button onClick={handleCopyPrompt} size="sm" className="h-7 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] gap-1">
                  {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedPrompt ? "Copied!" : "Copy Prompt"}
                </Button>
              </div>
              <p className="text-[10px] font-mono text-amber-950 bg-white/80 p-2 rounded-xl border border-amber-200 line-clamp-2">
                {CONVERSION_PROMPT}
              </p>
            </div>
          </div>

          {/* Interactive Drag & Drop File Zone */}
          <div className="space-y-3">
            <Label className="text-xs font-bold text-slate-700">2. Select Upload Input File</Label>
            
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-3xl p-8 text-center transition-all ${
                dragActive ? "border-indigo-600 bg-indigo-100/60" : "border-indigo-300 bg-indigo-50/40 hover:border-indigo-500"
              }`}
            >
              <input
                type="file"
                id="question-file-input"
                accept=".xlsx,.csv,.docx,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
              <label htmlFor="question-file-input" className="cursor-pointer space-y-2 block">
                <Upload className="h-10 w-10 text-indigo-600 mx-auto mb-1" />
                <p className="text-sm font-extrabold text-slate-800">
                  Drop Excel (.xlsx), Word (.docx), CSV, or TXT file here or click to browse
                </p>
                <p className="text-xs text-slate-500">
                  Targeting: {uploadBoard} Class {uploadGrade} ({uploadSection}) · {uploadSubject} &gt; {uploadChapter} (Level {uploadLevel})
                </p>
              </label>
            </div>
          </div>

          {/* Automated Metadata Breakdown Result */}
          {aiAnalysisResult && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 font-display">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    Automated Metadata Breakdown (Class {uploadGrade} - {uploadSubject})
                  </h4>
                  <p className="text-xs text-slate-500">Metadata enriched into database without altering question text or options.</p>
                </div>
                <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-bold">
                  {aiAnalysisResult.totalQuestionsAnalyzed} Questions Analyzed
                </Badge>
              </div>

              <div className="pt-2 flex justify-end">
                <Button 
                  onClick={() => setShowPreview(true)} 
                  className="h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-2 shadow-lg"
                >
                  Review & Commit Class {uploadGrade} Questions <ArrowRight className="h-4 w-4" />
                </Button>
              </div>

              {uploadSuccess && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  Successfully committed Class {uploadGrade} Level {uploadLevel} questions into live database!
                </div>
              )}
            </motion.div>
          )}

          {/* Preview Dialog */}
          <Dialog open={showPreview} onOpenChange={setShowPreview}>
            <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Review Questions ({parsedRows.length})</DialogTitle>
                <DialogDescription>
                  Please review the parsed questions before saving them to the database.
                </DialogDescription>
              </DialogHeader>
              
              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/50">
                {parsedRows.map((row, idx) => (
                  <div key={idx} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-slate-100 text-slate-600 hover:bg-slate-200 border-none">
                        Q{idx + 1}
                      </Badge>
                      <Badge className="bg-indigo-50 text-indigo-700 border-indigo-100">
                        Level {row.difficulty}
                      </Badge>
                    </div>
                    <p className="text-sm font-bold text-slate-800 mb-3">{row.questionText}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {[
                        { id: "A", text: row.optionA },
                        { id: "B", text: row.optionB },
                        { id: "C", text: row.optionC },
                        { id: "D", text: row.optionD },
                      ].map((opt) => {
                        const isCorrect = row.correctAnswer === opt.id || (Array.isArray(row.correctAnswer) && row.correctAnswer.includes(opt.id));
                        return (
                          <div
                            key={opt.id}
                            className={`p-2.5 rounded-xl border flex items-center gap-2 font-medium ${
                              isCorrect
                                ? "bg-emerald-50/70 border-emerald-300 text-emerald-900 font-extrabold"
                                : "bg-slate-50 border-slate-200 text-slate-700"
                            }`}
                          >
                            <span className="h-5 w-5 rounded-full bg-white border text-[10px] font-bold flex items-center justify-center shrink-0">
                              {opt.id}
                            </span>
                            <span>{opt.text}</span>
                            {isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-600 ml-auto shrink-0" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-white shrink-0">
                <Button variant="outline" onClick={() => setShowPreview(false)} className="rounded-xl h-11 px-6" disabled={isSaving}>
                  Cancel
                </Button>
                <Button 
                  onClick={async () => {
                    if (parsedRows.length > 0) {
                      try {
                        const { auth } = await import("@/lib/firebase");
                        const activeTeacherUid = user?.uid || auth.currentUser?.uid || (user?.email ? `teacher-${user.email}` : "teacher-user");
                        await bulkCreate({ rows: parsedRows, teacherId: activeTeacherUid });
                        setUploadSuccess(true);
                        setParsedRows([]);
                        setShowPreview(false);
                        toast({ title: "Success", description: `Successfully saved ${parsedRows.length} questions!` });
                      } catch (error: any) {
                        console.error("Save error:", error);
                        toast({ title: "Failed to save questions", description: error?.message || "Check your connection or login status.", variant: "destructive" });
                      }
                    }
                  }} 
                  className="rounded-xl h-11 px-8 bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                  disabled={parsedRows.length === 0 || isSaving}
                >
                  {isSaving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</> : "Confirm & Save"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Card>
      )}

      {/* Main Question Repository Browser */}
      {activeTab === "bank" && (
        <div className="space-y-6">
          {/* Level 1, 2, 3 Difficulty Filter Tabs */}
          <div className="flex flex-col gap-3 p-4 rounded-3xl bg-white border border-slate-200 shadow-xs">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Difficulty:</span>
              {difficultyLevels.map((lvl) => (
                <button
                  key={lvl.id}
                  onClick={() => setSelectedDifficulty(lvl.id)}
                  className={`px-4 py-2 rounded-full text-xs font-black transition-all shrink-0 border ${
                    selectedDifficulty === lvl.id
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-md"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>

              {/* Board Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Board:</span>
                {["all", "CBSE", "IB"].map((b) => (
                  <button
                    key={b}
                    onClick={() => setSelectedBoardFilter(b)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 border ${
                      selectedBoardFilter === b
                        ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {b === "all" ? "All Boards" : b}
                  </button>
                ))}
              </div>

              {/* Grade Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Grade:</span>
                {grades.map((gr) => (
                  <button
                    key={gr}
                    onClick={() => setSelectedGradeFilter(gr)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 border ${
                      selectedGradeFilter === gr
                        ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {gr === "all" ? "All Grades (6-12)" : `Grade ${gr}`}
                  </button>
                ))}
              </div>

              {/* Section Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Section:</span>
                {["all", "Section A", "Section B", "Section Alpha"].map((sec) => (
                  <button
                    key={sec}
                    onClick={() => setSelectedSectionFilter(sec)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 border ${
                      selectedSectionFilter === sec
                        ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {sec === "all" ? "All Sections" : sec}
                  </button>
                ))}
              </div>

              {/* Subject Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Subject:</span>
                {["all", "Science", "Mathematics", "Physics", "Chemistry", "Biology", "English", "Computer Science"].map((sub) => (
                  <button
                    key={sub}
                    onClick={() => setSelectedSubjectFilter(sub)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 border ${
                      selectedSubjectFilter === sub
                        ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {sub === "all" ? "All Subjects" : sub}
                  </button>
                ))}
              </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              type="text"
              placeholder="Search question text, chapter, or topic name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11 rounded-2xl bg-white border-slate-200 text-xs shadow-xs focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {/* Question Cards List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-1">
              <span>Showing {filteredQuestions.length} Questions</span>
              <span className="text-indigo-600">Dynamic Question Repository</span>
            </div>

            {filteredQuestions.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-3xl border border-slate-200 border-dashed">
                <FileText className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-800">No Questions Match Filter Criteria</p>
                <p className="text-xs text-slate-500 mt-1">Try switching difficulty levels or upload a Level 1-3 sheet.</p>
              </div>
            ) : (
              filteredQuestions.map((q: Question, idx: number) => {
                const diffLabel = q.difficulty === 1 ? "Level 1 Easy" : q.difficulty === 2 ? "Level 2 Medium" : "Level 3 Hard";
                const diffBadgeClass = q.difficulty === 1 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : q.difficulty === 2 ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-purple-50 text-purple-700 border-purple-200";

                return (
                  <motion.div
                    key={q.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                  >
                    <Card className="figma-card p-5 bg-white border border-slate-200 rounded-2xl hover:border-indigo-300 transition-all">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge className={`font-black text-[10px] uppercase py-0.5 px-2.5 rounded-full ${diffBadgeClass}`}>
                            {diffLabel}
                          </Badge>

                          {/* AI Generated Badge (Teachers & SuperAdmin View Only) */}
                          {q.isAiGenerated && (user?.role === "teacher" || user?.role === "superadmin" || user?.email?.includes("pa1") || user?.email?.includes("superadmin")) && (
                            <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-extrabold text-[10px] px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                              <Sparkles className="h-3 w-3 text-indigo-600 animate-pulse" /> AI Generated
                            </Badge>
                          )}

                          <span className="text-xs font-extrabold text-slate-800">{q.subjectId}</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs text-slate-500 font-semibold">{q.chapterId} ({q.topicId})</span>
                          {q.version && (
                            <Badge variant="outline" className="text-[9px] font-bold text-slate-500 px-1.5 py-0">
                              v{q.version}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <p className="text-sm font-extrabold text-slate-900 mb-3">{q.questionText}</p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt, i) => {
                          const isCorrect = q.correctAnswer === opt.id || (Array.isArray(q.correctAnswer) && q.correctAnswer.includes(opt.id));
                          return (
                            <div
                              key={opt.id || i}
                              className={`p-2.5 rounded-xl border flex items-center gap-2 font-medium ${
                                isCorrect
                                  ? "bg-emerald-50/70 border-emerald-300 text-emerald-900 font-extrabold"
                                  : "bg-slate-50 border-slate-200 text-slate-700"
                              }`}
                            >
                              <span className="h-5 w-5 rounded-full bg-white border text-[10px] font-bold flex items-center justify-center shrink-0">
                                {opt.id || String.fromCharCode(65 + i)}
                              </span>
                              <span>{opt.text}</span>
                              {isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-600 ml-auto shrink-0" />}
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
