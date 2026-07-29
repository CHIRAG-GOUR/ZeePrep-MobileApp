import { Users } from "lucide-react";

export default function UsersPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Users className="h-6 w-6 text-indigo-600" />
          User Management
        </h1>
        <p className="text-sm text-slate-500 mt-1">Manage students, teachers, and administrators.</p>
      </div>
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
        <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-bold text-slate-800">No Users Found</p>
        <p className="text-xs text-slate-500 mt-1">Users will appear here once they are registered.</p>
      </div>
    </div>
  );
}
