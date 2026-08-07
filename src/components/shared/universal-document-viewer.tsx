"use client";

import { useState, useEffect } from "react";
import { FileText, FileSpreadsheet, ExternalLink, RefreshCw, Eye, AlertCircle, FileCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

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
  const [engine, setEngine] = useState<"office" | "google" | "raw">("office");
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textFetchFailed, setTextFetchFailed] = useState(false);

  const isExcel = resourceType === "excel" || fileName?.match(/\.(xlsx|xls|csv)$/i);
  const isWord = resourceType === "word" || fileName?.match(/\.(docx|doc)$/i);
  const isPpt = resourceType === "ppt" || fileName?.match(/\.(pptx|ppt)$/i);
  const isText = resourceType === "text" || fileName?.match(/\.(txt|log|md|json)$/i);

  // For text files, attempt direct fetch for line-number view, fallback to iframe
  useEffect(() => {
    if (isText && fileUrl) {
      setTextContent(null);
      setTextFetchFailed(false);
      fetch(fileUrl)
        .then((res) => {
          if (!res.ok) throw new Error("HTTP error");
          return res.text();
        })
        .then((txt) => setTextContent(txt))
        .catch(() => setTextFetchFailed(true));
    }
  }, [fileUrl, isText]);

  const officeViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`;
  const googleViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`;

  return (
    <div className="w-full h-[530px] rounded-2xl border border-slate-200 bg-white flex flex-col overflow-hidden shadow-xs">
      {/* Top Engine & Status Toolbar */}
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
            <h4 className="text-xs font-bold text-white truncate max-w-[220px] sm:max-w-xs">
              {title}
            </h4>
            <p className="text-[10px] text-slate-400 font-mono truncate">
              {fileName || `${resourceType.toUpperCase()} File`}
            </p>
          </div>
        </div>

        {/* Engine Switcher Tabs (For Office / Word / Excel / PPT) */}
        {(isExcel || isWord || isPpt) && (
          <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setEngine("office")}
              className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                engine === "office"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Microsoft Office Engine
            </button>
            <button
              onClick={() => setEngine("google")}
              className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                engine === "google"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Google Engine
            </button>
          </div>
        )}

        {/* Direct Link Action */}
        <a
          href={fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors shrink-0"
        >
          <ExternalLink className="h-3 w-3" />
          <span>Open File</span>
        </a>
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
            src={engine === "office" ? officeViewerUrl : googleViewerUrl}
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

      {/* Footer Info */}
      <div className="px-4 py-2 bg-white border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-medium shrink-0">
        <span className="flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5 text-indigo-600" />
          <span>Anti-Download In-Browser Stream</span>
        </span>
        <span className="text-[10px] text-slate-400 font-mono">
          Powered by ZeePrep Secure Viewer
        </span>
      </div>
    </div>
  );
}
