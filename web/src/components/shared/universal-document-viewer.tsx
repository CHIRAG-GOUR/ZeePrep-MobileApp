"use client";

import { useState, useEffect } from "react";
import { FileText, FileSpreadsheet, FileCode } from "lucide-react";

interface UniversalDocumentViewerProps {
  fileUrl: string;
  title: string;
  resourceType: "excel" | "word" | "text" | "pdf" | "ppt" | string;
  fileName?: string;
}

export function UniversalDocumentViewer({
  fileUrl,
  title,
  resourceType,
  fileName,
}: UniversalDocumentViewerProps) {
  const [textContent, setTextContent] = useState<string | null>(null);

  const isExcel = resourceType === "excel" || fileName?.match(/\.(xlsx|xls|csv)$/i);
  const isWord = resourceType === "word" || fileName?.match(/\.(docx|doc)$/i);
  const isPpt = resourceType === "ppt" || fileName?.match(/\.(pptx|ppt)$/i);
  const isText = resourceType === "text" || fileName?.match(/\.(txt|log|md|json)$/i);

  // For text files, attempt direct fetch for formatted line view
  useEffect(() => {
    if (isText && fileUrl) {
      setTextContent(null);
      fetch(fileUrl)
        .then((res) => {
          if (!res.ok) throw new Error("HTTP error");
          return res.text();
        })
        .then((txt) => setTextContent(txt))
        .catch(() => setTextContent(null));
    }
  }, [fileUrl, isText]);

  // Google Viewer Engine is used exclusively for Word, Excel, and PPT files
  const googleViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`;

  return (
    <div className="w-full h-[530px] rounded-2xl border border-slate-200 bg-white flex flex-col overflow-hidden shadow-xs">
      {/* Top Toolbar */}
      <div className="p-3 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 select-none">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shrink-0">
            {isExcel ? (
              <FileSpreadsheet className="h-4 w-4" />
            ) : isText ? (
              <FileCode className="h-4 w-4" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-white truncate max-w-[280px] sm:max-w-md">
              {title}
            </h4>
            <p className="text-[10px] text-slate-400 font-mono truncate">
              {fileName || `${resourceType.toUpperCase()} File`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-extrabold text-indigo-300 bg-indigo-950/90 px-2.5 py-1 rounded-lg border border-indigo-800/80">
            Google Engine
          </span>
        </div>
      </div>

      {/* Document Content View Area */}
      <div className="flex-1 w-full bg-slate-100 relative overflow-hidden">
        {isText ? (
          textContent !== null ? (
            <div className="h-full w-full overflow-auto p-6 bg-slate-900 text-slate-100 font-mono text-xs select-text leading-relaxed">
              <pre className="whitespace-pre-wrap">{textContent}</pre>
            </div>
          ) : (
            <iframe
              src={fileUrl}
              className="w-full h-full border-none bg-white font-mono text-xs"
              title={title}
            />
          )
        ) : isExcel || isWord || isPpt ? (
          <iframe
            src={googleViewerUrl}
            className="w-full h-full border-none bg-white"
            title={title}
            allowFullScreen
          />
        ) : (
          <iframe
            src={`${fileUrl}#toolbar=0&navpanes=0&scrollbar=0`}
            className="w-full h-full border-none bg-white"
            title={title}
          />
        )}
      </div>
    </div>
  );
}
