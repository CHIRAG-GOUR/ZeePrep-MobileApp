import { Sparkles } from "lucide-react";

export default function DiagnosticsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-indigo-600" />
          Diagnostic Insights
        </h1>
        <p className="text-sm text-slate-500 mt-1">Advanced telemetry and insights engine.</p>
      </div>
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
        <Sparkles className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-bold text-slate-800">Engine Initializing</p>
        <p className="text-xs text-slate-500 mt-1">More data points required to generate diagnostics.</p>
      </div>
    </div>
  );
}
