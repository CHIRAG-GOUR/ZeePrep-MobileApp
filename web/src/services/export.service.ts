import * as XLSX from "xlsx";

/**
 * Enterprise Multi-Format Export Engine
 * Supports exporting structured datasets to Excel (.xlsx) and CSV (.csv).
 */
export function exportToExcel<T extends Record<string, unknown>>(
  data: T[],
  filename: string = "export_data",
  sheetName: string = "Data"
): void {
  if (!data || data.length === 0) return;
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${filename}.xlsx`, { bookType: "xlsx" });
}

export function exportToCSV<T extends Record<string, unknown>>(
  data: T[],
  filename: string = "export_data"
): void {
  if (!data || data.length === 0) return;
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
  XLSX.writeFile(workbook, `${filename}.csv`, { bookType: "csv" });
}

export function exportToPDF(): void {
  window.print();
}
