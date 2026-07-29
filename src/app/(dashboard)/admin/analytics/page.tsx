import { BarChart3 } from "lucide-react";

export default function AnalyticsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-indigo-600" />
          Global Analytics
        </h1>
        <p className="text-sm text-slate-500 mt-1">View system-wide telemetry and performance metrics.</p>
      </div>
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
        <BarChart3 className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-bold text-slate-800">No Data Available</p>
        <p className="text-xs text-slate-500 mt-1">Analytics will generate once students complete exams.</p>
      </div>
    </div>
  );
}
