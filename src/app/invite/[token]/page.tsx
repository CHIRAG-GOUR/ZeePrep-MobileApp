import { Suspense } from "react";
import { InviteActivationView } from "@/components/auth/invite-activation-view";
import { Loader2 } from "lucide-react";

export function generateStaticParams() {
  return [
    { token: "default" },
    { token: "sample" },
  ];
}

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
          <Loader2 className="h-10 w-10 text-indigo-400 animate-spin" />
        </div>
      }
    >
      <InviteActivationView />
    </Suspense>
  );
}
