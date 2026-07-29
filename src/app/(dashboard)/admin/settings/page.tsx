import { Settings } from "lucide-react";

export default function SettingsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Settings className="h-6 w-6 text-indigo-600" />
          Platform Settings
        </h1>
        <p className="text-sm text-slate-500 mt-1">Configure global platform behavior and integrations.</p>
      </div>
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
        <Settings className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-bold text-slate-800">Settings Configuration</p>
        <p className="text-xs text-slate-500 mt-1">Platform settings are currently using defaults.</p>
      </div>
    </div>
  );
}
