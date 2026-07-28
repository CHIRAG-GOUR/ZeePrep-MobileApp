"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { useBulkUpload } from "@/hooks/use-bulk-upload";
import { generateTemplate } from "@/lib/excel-parser";
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Download, Loader2, X } from "lucide-react";

export function BulkUploadPanel() {
  const { validateFile, uploadValidated, validationResult, isValidating, isUploading, reset } = useBulkUpload();
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (!file.name.match(/\.(xlsx|xls|csv)$/)) return;
    validateFile(file);
  };

  const handleDownloadTemplate = () => {
    const blob = generateTemplate();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zeeprep_question_template.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Upload className="h-6 w-6 text-indigo-500" />
          Bulk Question Upload
        </h2>
        <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
          <Download className="h-4 w-4 mr-1" /> Download Template
        </Button>
      </div>

      {/* Drop Zone */}
      {!validationResult && (
        <Card>
          <CardContent className="p-0">
            <motion.div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
              onClick={() => fileRef.current?.click()}
              className={`flex flex-col items-center justify-center py-16 px-4 cursor-pointer transition-all duration-300 border-2 border-dashed rounded-2xl m-2 ${dragOver ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`}
            >
              {isValidating ? (
                <Loader2 className="h-12 w-12 text-indigo-500 animate-spin mb-4" />
              ) : (
                <div className="h-16 w-16 rounded-2xl bg-indigo-50 flex items-center justify-center mb-4">
                  <FileSpreadsheet className="h-8 w-8 text-indigo-500" />
                </div>
              )}
              <p className="text-sm font-semibold text-slate-700">
                {isValidating ? "Validating..." : "Drop your Excel/CSV file here"}
              </p>
              <p className="text-xs text-slate-400 mt-1">or click to browse</p>
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            </motion.div>
          </CardContent>
        </Card>
      )}

      {/* Validation Results */}
      <AnimatePresence>
        {validationResult && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Validation Results</CardTitle>
                  <Button variant="ghost" size="sm" onClick={reset}><X className="h-4 w-4" /></Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-4 rounded-xl bg-slate-50">
                    <div className="text-2xl font-bold text-slate-800">{validationResult.totalRows}</div>
                    <p className="text-xs text-slate-500">Total Rows</p>
                  </div>
                  <div className="text-center p-4 rounded-xl bg-emerald-50">
                    <div className="text-2xl font-bold text-emerald-700">{validationResult.valid.length}</div>
                    <p className="text-xs text-emerald-600">Valid</p>
                  </div>
                  <div className="text-center p-4 rounded-xl bg-red-50">
                    <div className="text-2xl font-bold text-red-700">{validationResult.errors.length}</div>
                    <p className="text-xs text-red-600">Errors</p>
                  </div>
                </div>

                {validationResult.errors.length > 0 && (
                  <div className="rounded-xl border border-red-200 overflow-hidden">
                    <Table>
                      <TableHeader><TableRow><TableHead>Row</TableHead><TableHead>Error</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {validationResult.errors.slice(0, 10).map((err, i) => (
                          <TableRow key={i}>
                            <TableCell><Badge variant="destructive">{err.row}</Badge></TableCell>
                            <TableCell className="text-sm text-red-600">{err.message}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {validationResult.errors.length > 10 && (
                      <p className="text-xs text-slate-500 p-3 text-center">...and {validationResult.errors.length - 10} more errors</p>
                    )}
                  </div>
                )}

                <Button
                  className="w-full"
                  onClick={uploadValidated}
                  disabled={validationResult.valid.length === 0 || isUploading}
                >
                  {isUploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                  Upload {validationResult.valid.length} Valid Questions
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}