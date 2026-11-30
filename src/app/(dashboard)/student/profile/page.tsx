"use client";

import { useAuthStore } from "@/stores/auth-store";
import { UserProfileView } from "@/components/profile/user-profile-view";

export default function StudentProfilePage() {
  const { user } = useAuthStore();

  if (!user) return null;

  return (
    <div className="py-2">
      <UserProfileView user={user} />
    </div>
  );
}
