"use client";

import { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import { Table, FileSpreadsheet, Search, Loader2, AlertCircle, RefreshCw, Layers } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { downloadStorageBlob } from "@/lib/storage";

interface ExcelViewerProps {
  fileUrl: string;
  title?: string;
}

export function ExcelViewer({ fileUrl, title }: ExcelViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sheets, setSheets] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>("");
  const [dataMap, setDataMap] = useState<Record<string, any[][]>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const loadExcelFile = async () => {
    setLoading(true);
    setError(null);
    try {
      // Download raw Blob via Firebase Storage SDK (bypasses browser CORS policy)
      const blob = await downloadStorageBlob(fileUrl);
      const arrayBuffer = await blob.arrayBuffer();

      const workbook = XLSX.read(arrayBuffer, { type: "array" });

      if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
        throw new Error("No worksheets found in this Excel file.");
      }

      const map: Record<string, any[][]> = {};
      workbook.SheetNames.forEach((name) => {
        const sheet = workbook.Sheets[name];
        const jsonRows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: "" });
        map[name] = jsonRows;
      });

      setSheets(workbook.SheetNames);
      setActiveSheet(workbook.SheetNames[0]);
      setDataMap(map);
    } catch (err: unknown) {
      console.error("[ExcelViewer] Load Error:", err);
      const msg = err instanceof Error ? err.message : "Failed to load Excel spreadsheet.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (fileUrl) {
      loadExcelFile();
    }
  }, [fileUrl]);

  if (loading) {
    return (
      <div className="w-full h-[500px] rounded-2xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-xs">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-slate-800">Reading Excel Spreadsheet...</h4>
          <p className="text-xs text-slate-500 font-medium">Parsing workbook worksheets & cells offline</p>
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
          <h4 className="text-sm font-bold text-red-900">Unable to Preview Excel File</h4>
          <p className="text-xs text-red-600 mt-1">{error}</p>
        </div>
        <div className="flex gap-2 mt-2">
          <Button onClick={loadExcelFile} variant="outline" className="h-9 px-4 text-xs font-bold gap-1.5 rounded-xl border-red-200 text-red-700 hover:bg-red-100 cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5" /> Retry Loading
          </Button>
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center h-9 px-4 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-xs"
          >
            Open Original File
          </a>
        </div>
      </div>
    );
  }

  const currentRows = dataMap[activeSheet] || [];
  const filteredRows = searchQuery.trim()
    ? currentRows.filter((row, idx) =>
        idx === 0 ||
        row.some((cell) =>
          String(cell).toLowerCase().includes(searchQuery.toLowerCase())
        )
      )
    : currentRows;

  // Determine maximum column count
  const maxCols = currentRows.reduce((max, row) => Math.max(max, row.length), 0);
  const colHeaders = Array.from({ length: maxCols }, (_, i) => {
    let code = "";
    let temp = i;
    while (temp >= 0) {
      code = String.fromCharCode((temp % 26) + 65) + code;
      temp = Math.floor(temp / 26) - 1;
    }
    return code;
  });

  return (
    <div className="w-full h-[520px] rounded-2xl border border-slate-200 bg-white flex flex-col overflow-hidden shadow-xs select-text">
      {/* Top Toolbar */}
      <div className="p-3.5 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs">
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white truncate max-w-[250px] sm:max-w-xs">
              {title || "Excel Worksheet"}
            </h4>
            <p className="text-[10px] text-slate-400 font-mono">
              Offline Client-Side Spreadsheet Viewer · {currentRows.length} Rows · {maxCols} Columns
            </p>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search spreadsheet data..."
            className="h-8 text-xs pl-8 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 rounded-xl focus-visible:ring-emerald-500"
          />
        </div>
      </div>

      {/* Sheet Tabs */}
      {sheets.length > 1 && (
        <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1 mr-1">
            <Layers className="h-3 w-3" /> Sheets:
          </span>
          {sheets.map((sheetName) => (
            <button
              key={sheetName}
              onClick={() => setActiveSheet(sheetName)}
              className={`px-3 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                activeSheet === sheetName
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-white text-slate-700 hover:bg-slate-200 border border-slate-200"
              }`}
            >
              {sheetName}
            </button>
          ))}
        </div>
      )}

      {/* Grid Table Container */}
      <div className="flex-1 overflow-auto bg-slate-50">
        {filteredRows.length === 0 ? (
          <div className="h-full flex items-center justify-center p-8 text-center text-xs text-slate-500 font-bold">
            No rows match your search query "{searchQuery}".
          </div>
        ) : (
          <table className="w-full border-collapse text-xs select-text">
            <thead>
              <tr className="bg-slate-200/80 sticky top-0 z-10 border-b border-slate-300">
                <th className="w-12 py-1.5 px-2 text-center text-[10px] font-bold text-slate-500 border-r border-slate-300 bg-slate-200 shrink-0">
                  #
                </th>
                {colHeaders.map((colName, cIdx) => (
                  <th
                    key={cIdx}
                    className="py-1.5 px-3 text-left font-bold text-slate-700 border-r border-slate-300 min-w-[120px] max-w-[280px] bg-slate-200/90 font-mono text-[11px]"
                  >
                    {colName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, rIdx) => {
                const isHeaderRow = rIdx === 0;
                return (
                  <tr
                    key={rIdx}
                    className={`border-b border-slate-200 hover:bg-emerald-50/50 transition-colors ${
                      isHeaderRow ? "bg-emerald-100/60 font-bold text-slate-900" : rIdx % 2 === 0 ? "bg-white" : "bg-slate-50/80"
                    }`}
                  >
                    <td className="py-1.5 px-2 text-center text-[10px] font-bold text-slate-400 border-r border-slate-200 bg-slate-100/80">
                      {rIdx + 1}
                    </td>
                    {colHeaders.map((_, cIdx) => {
                      const cellValue = row[cIdx] !== undefined && row[cIdx] !== null ? String(row[cIdx]) : "";
                      return (
                        <td
                          key={cIdx}
                          className={`py-2 px-3 border-r border-slate-200 truncate min-w-[120px] max-w-[280px] text-xs ${
                            isHeaderRow ? "font-extrabold text-emerald-950 uppercase tracking-tight" : "text-slate-800"
                          }`}
                          title={cellValue}
                        >
                          {cellValue || <span className="text-slate-300 text-[10px] font-mono">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Info */}
      <div className="px-4 py-2 bg-white border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-medium shrink-0">
        <span>Active Sheet: <strong className="text-slate-800">{activeSheet}</strong></span>
        <span>Showing {filteredRows.length} of {currentRows.length} rows</span>
      </div>
    </div>
  );
}
