import { BulkUploadPanel } from "@/components/admin/bulk-upload-panel";

export default function BulkUploadPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800">Question Bank Manager</h1>
        <p className="text-sm text-slate-500 mt-1">Import assessment questions in bulk via Excel/CSV</p>
      </div>
      <BulkUploadPanel />
    </div>
  );
}