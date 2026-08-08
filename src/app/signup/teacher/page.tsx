"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function SignupTeacherRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const token = searchParams.get("token");
    const query = token ? `?token=${token}` : "";
    router.replace(`/register/teacher${query}`);
  }, [router, searchParams]);

  return (
    <div className="min-h-screen bg-[#F4F5F9] flex items-center justify-center text-xs font-bold text-slate-500">
      Redirecting to Teacher Registration...
    </div>
  );
}
