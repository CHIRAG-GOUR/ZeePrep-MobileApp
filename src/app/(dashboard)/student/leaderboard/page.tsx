import { StudentLeaderboardView } from "@/components/shared/student-leaderboard-view";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Class Leaderboard | ZeePrep Student",
  description: "View top performers and rank in your class",
};

export default function StudentLeaderboardPage() {
  return <StudentLeaderboardView />;
}
