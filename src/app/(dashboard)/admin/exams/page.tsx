import { Brain } from "lucide-react";

export default function ExamsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Brain className="h-6 w-6 text-indigo-600" />
          Exams Management
        </h1>
        <p className="text-sm text-slate-500 mt-1">Monitor all active, scheduled, and completed exams.</p>
      </div>
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
        <Brain className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-bold text-slate-800">No Exams Found</p>
        <p className="text-xs text-slate-500 mt-1">Exams assigned by teachers will appear here.</p>
      </div>
    </div>
  );
}
