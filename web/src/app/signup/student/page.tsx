"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SignupStudentRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/register/student");
  }, [router]);

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center text-xs font-bold text-slate-500">
      Redirecting to Student Registration...
    </div>
  );
}
