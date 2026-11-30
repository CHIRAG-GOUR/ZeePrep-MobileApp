import { BookOpen } from "lucide-react";

export default function SubjectsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-indigo-600" />
          Subject Management
        </h1>
        <p className="text-sm text-slate-500 mt-1">Manage dynamic subjects mapped to grades.</p>
      </div>
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
        <BookOpen className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-bold text-slate-800">No Subjects Configured</p>
        <p className="text-xs text-slate-500 mt-1">Add custom subjects to see them listed here.</p>
      </div>
    </div>
  );
}
