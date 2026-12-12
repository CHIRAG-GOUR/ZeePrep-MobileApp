"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBulkUpload } from "@/hooks/use-bulk-upload";
import { generateTemplate } from "@/lib/excel-parser";
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, Download, Loader2, X, RefreshCcw, FileText } from "lucide-react";

export function BulkUploadPanel() {
  const [board, setBoard] = useState("CBSE");
  const [grade, setGrade] = useState("6");
  const [subject, setSubject] = useState("Science");
  const [versionNotes, setVersionNotes] = useState("Imported question set");
  const dragRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    validateAndPrepare,
    confirmAndSave,
    currentStep,
    progressPercent,
    validationResult,
    duplicateCount,
    isSaving,
    reset,
  } = useBulkUpload();

  const handleFileSelect = (file: File) => {
    if (!file.name.match(/\.(xlsx|xls|csv)$/i)) return;
    validateAndPrepare(file, board, grade, subject);
  };

  const handleDownloadTemplate = () => {
    const blob = generateTemplate();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zeeprep_template_${grade}_${subject}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-display flex items-center gap-2">
            <Upload className="h-6 w-6 text-indigo-600" /> Smart Question Upload Workflow
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload, validate, background analyze, preview, and confirm before saving to live Question Bank
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="h-9 text-xs font-bold gap-1 rounded-xl">
          <Download className="h-4 w-4 text-indigo-600" /> Download Excel Template
        </Button>
      </div>

      {/* Target Hierarchy Selection */}
      <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Target Board</label>
            <Select value={board} onValueChange={setBoard}>
              <SelectTrigger className="h-10 rounded-xl bg-white border-slate-200 text-xs font-bold">
                <SelectValue placeholder="Board" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CBSE">CBSE</SelectItem>
                <SelectItem value="ICSE">ICSE</SelectItem>
                <SelectItem value="IB">IB</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Target Class</label>
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger className="h-10 rounded-xl bg-white border-slate-200 text-xs font-bold">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent>
                {["6", "7", "8", "9", "10", "11", "12"].map((g) => (
                  <SelectItem key={g} value={g}>Class {g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Target Subject</label>
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger className="h-10 rounded-xl bg-white border-slate-200 text-xs font-bold">
                <SelectValue placeholder="Subject" />
              </SelectTrigger>
              <SelectContent>
                {["Science", "Mathematics", "Physics", "Chemistry", "Biology", "English", "Computer Science"].map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Progress Workflow Bar */}
      {currentStep !== "idle" && (
        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl space-y-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-indigo-700 uppercase font-mono flex items-center gap-2">
              {currentStep === "saving" && <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />}
              {currentStep === "completed" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              Pipeline Stage: <span className="text-slate-900 font-extrabold">{currentStep}</span>
            </span>
            <span className="text-slate-500 font-mono">{progressPercent}%</span>
          </div>
          <Progress value={progressPercent} className="h-2 bg-slate-100" />
        </Card>
      )}

      {/* Drop Zone */}
      {currentStep === "idle" && (
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl overflow-hidden">
          <CardContent className="p-0">
            <div
              ref={dragRef}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) handleFileSelect(f);
              }}
              onClick={() => fileRef.current?.click()}
              className="flex flex-col items-center justify-center py-16 px-4 cursor-pointer hover:bg-indigo-50/40 transition-all border-2 border-dashed border-slate-200 m-3 rounded-2xl text-center"
            >
              <div className="h-16 w-16 rounded-2xl bg-indigo-50 flex items-center justify-center mb-4 text-indigo-600 shadow-xs">
                <FileSpreadsheet className="h-8 w-8" />
              </div>
              <p className="text-sm font-bold text-slate-800">
                Drop your Excel (.xlsx) or CSV file here
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Targeting: {board} | Class {grade} | {subject}
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileSelect(f);
                }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Interactive Preview & Validation Summary */}
      <AnimatePresence>
        {validationResult && currentStep === "preview" && (
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 font-display">Validation & Duplicate Report</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Review items before final Firestore commit</p>
                </div>
                <Button variant="ghost" size="sm" onClick={reset} className="h-8 w-8 rounded-full">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-4 gap-3 text-center">
                <div className="p-3 bg-canvas rounded-2xl border border-slate-200">
                  <p className="text-xl font-black text-slate-900 font-display">{validationResult.totalRows}</p>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Total Rows</p>
                </div>
                <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
                  <p className="text-xl font-black text-emerald-700 font-display">{validationResult.valid.length}</p>
                  <p className="text-[10px] font-bold text-emerald-600 uppercase font-mono">Valid Questions</p>
                </div>
                <div className="p-3 bg-rose-50 rounded-2xl border border-rose-200">
                  <p className="text-xl font-black text-rose-700 font-display">{validationResult.errors.length}</p>
                  <p className="text-[10px] font-bold text-rose-600 uppercase font-mono">Format Errors</p>
                </div>
                <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200">
                  <p className="text-xl font-black text-amber-700 font-display">{duplicateCount}</p>
                  <p className="text-[10px] font-bold text-amber-600 uppercase font-mono">Duplicates</p>
                </div>
              </div>

              {/* Duplicate Notice */}
              {duplicateCount > 0 && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span><strong>{duplicateCount} question(s)</strong> match existing text in Firestore. They will be imported as new items.</span>
                </div>
              )}

              {/* Errors List */}
              {validationResult.errors.length > 0 && (
                <div className="rounded-2xl border border-rose-200 overflow-hidden text-xs">
                  <div className="p-2.5 bg-rose-50 font-bold text-rose-700 border-b border-rose-200">Validation Error Breakdown</div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-rose-100 bg-white">
                    {validationResult.errors.map((err, i) => (
                      <div key={i} className="p-2 flex items-center gap-2 text-rose-700">
                        <Badge variant="destructive" className="text-[10px]">Row {err.row}</Badge>
                        <span>{err.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Version Notes Input */}
              <div className="space-y-1.5 pt-2">
                <label className="text-xs font-bold text-slate-700">Question Bank Version Notes</label>
                <Input
                  value={versionNotes}
                  onChange={(e) => setVersionNotes(e.target.value)}
                  aria-label="e.g. Added Chapter 3 Mechanics Level 2 questions" placeholder="e.g. Added Chapter 3 Mechanics Level 2 questions"
                  className="h-10 rounded-xl bg-white border-slate-200 text-xs font-medium"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <Button variant="outline" onClick={reset} className="h-10 rounded-xl text-xs font-bold">
                  Cancel Upload
                </Button>
                <Button
                  onClick={() => confirmAndSave(versionNotes)}
                  disabled={validationResult.valid.length === 0 || isSaving}
                  className="h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-2 shadow-md"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Confirm & Save {validationResult.valid.length} Questions to Firestore
                </Button>
              </div>
            </Card>
          </motion.div>
        )}

        {currentStep === "completed" && (
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
            <Card className="figma-card p-8 bg-white border border-slate-200 rounded-3xl text-center space-y-4">
              <div className="h-14 w-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-black text-slate-900 font-display">Questions Uploaded Successfully</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                All confirmed questions are saved to Cloud Firestore and enriched with AI background metadata.
              </p>
              <Button onClick={reset} className="h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-1.5 shadow-md">
                <RefreshCcw className="h-4 w-4" /> Upload Another File
              </Button>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}