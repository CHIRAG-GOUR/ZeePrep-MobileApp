import { StudentRosterTable } from "@/components/teacher/student-roster-table";

export default function RosterPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800">Student Roster</h1>
        <p className="text-sm text-slate-500 mt-1">Track student performance and identify at-risk learners</p>
      </div>
      <StudentRosterTable />
    </div>
  );
}