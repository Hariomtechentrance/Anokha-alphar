"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "./api-client";

export function LogoutButton({ className = "btn btn-outline", redirectTo = "/" }: { className?: string; redirectTo?: string }) {
  const router = useRouter();
  return (
    <button
      className={className}
      onClick={async () => {
        await api("/api/auth/logout", { method: "POST" });
        router.push(redirectTo);
        router.refresh();
      }}
    >
      <LogOut className="size-4" /> Log out
    </button>
  );
}
