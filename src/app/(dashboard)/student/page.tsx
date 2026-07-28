import { AnalyticsDashboard } from "@/components/student/analytics-dashboard";

export default function StudentDashboardPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800">Student Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Track your progress and improve your performance</p>
      </div>
      <AnalyticsDashboard />
    </div>
  );
}