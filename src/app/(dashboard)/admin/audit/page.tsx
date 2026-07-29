import { Activity } from "lucide-react";

export default function AuditLogsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Activity className="h-6 w-6 text-indigo-600" />
          Audit Logs
        </h1>
        <p className="text-sm text-slate-500 mt-1">System activity and security events.</p>
      </div>
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
        <Activity className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-bold text-slate-800">No Events Logged</p>
        <p className="text-xs text-slate-500 mt-1">Recent system activities will be securely logged here.</p>
      </div>
    </div>
  );
}
