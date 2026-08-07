"use client";

import { useState, useEffect } from "react";
import mammoth from "mammoth";
import { FileText, Loader2, AlertCircle, RefreshCw, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { downloadStorageBlob } from "@/lib/storage";

interface DocumentViewerProps {
  fileUrl: string;
  title?: string;
  fileName?: string;
}

export function DocumentViewer({ fileUrl, title, fileName }: DocumentViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [htmlContent, setHtmlContent] = useState<string>("");
  const [isRawText, setIsRawText] = useState(false);

  const loadDocument = async () => {
    setLoading(true);
    setError(null);
    try {
      const blob = await downloadStorageBlob(fileUrl);
      const arrayBuffer = await blob.arrayBuffer();

      // Check if file is docx
      const isDocx = fileName?.toLowerCase().endsWith(".docx") || fileUrl.toLowerCase().includes(".docx");

      if (isDocx) {
        const result = await mammoth.convertToHtml({ arrayBuffer });
        setHtmlContent(result.value || "<p class='text-slate-400 italic'>Empty document content.</p>");
        setIsRawText(false);
      } else {
        // Plain text (.txt, .doc fallback, .csv, etc.)
        const decoder = new TextDecoder("utf-8");
        const text = decoder.decode(arrayBuffer);
        setHtmlContent(text);
        setIsRawText(true);
      }
    } catch (err: unknown) {
      console.error("[DocumentViewer] Error reading document:", err);
      const msg = err instanceof Error ? err.message : "Failed to load document preview.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (fileUrl) {
      loadDocument();
    }
  }, [fileUrl]);

  if (loading) {
    return (
      <div className="w-full h-[500px] rounded-2xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="h-12 w-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shadow-xs">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-slate-800">Reading Document Content...</h4>
          <p className="text-xs text-slate-500 font-medium">Parsing text & formatting offline</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-[500px] rounded-2xl border border-red-200 bg-red-50/50 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="h-12 w-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shadow-xs">
          <AlertCircle className="h-6 w-6" />
        </div>
        <div className="max-w-md">
          <h4 className="text-sm font-bold text-red-900">Unable to Display Document</h4>
          <p className="text-xs text-red-600 mt-1">{error}</p>
        </div>
        <div className="flex gap-2 mt-2">
          <Button onClick={loadDocument} variant="outline" className="h-9 px-4 text-xs font-bold gap-1.5 rounded-xl border-red-200 text-red-700 hover:bg-red-100 cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center h-9 px-4 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
          >
            Open File directly
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-[520px] rounded-2xl border border-slate-200 bg-white flex flex-col overflow-hidden shadow-xs">
      {/* Header Bar */}
      <div className="p-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white truncate max-w-[250px] sm:max-w-md">
              {title || fileName || "Document Stream"}
            </h4>
            <p className="text-[10px] text-slate-400 font-mono">
              Offline Client-Side Document Viewer · Protection active
            </p>
          </div>
        </div>

        <Badge variant="outline" className="border-slate-700 text-slate-300 font-semibold text-[10px]">
          In-App Reader
        </Badge>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 select-text">
        <div className="max-w-3xl mx-auto bg-white p-8 rounded-2xl border border-slate-200/80 shadow-xs min-h-full">
          {isRawText ? (
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed font-normal">
              {htmlContent}
            </pre>
          ) : (
            <div
              className="prose prose-slate max-w-none text-xs leading-relaxed text-slate-800"
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
