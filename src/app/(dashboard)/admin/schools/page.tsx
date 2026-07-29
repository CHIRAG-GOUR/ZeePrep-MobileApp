import { Building2 } from "lucide-react";

export default function SchoolsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Building2 className="h-6 w-6 text-indigo-600" />
          Schools & Institutions
        </h1>
        <p className="text-sm text-slate-500 mt-1">Manage connected schools and institutions.</p>
      </div>
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
        <Building2 className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-bold text-slate-800">No Schools Configured</p>
        <p className="text-xs text-slate-500 mt-1">Configure schools to manage their cohorts and teachers.</p>
      </div>
    </div>
  );
}
