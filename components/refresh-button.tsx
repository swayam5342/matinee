"use client";

import { Shuffle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function RefreshButton({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button className="button button-quiet" disabled={pending} onClick={() => start(() => router.refresh())}>
      <Shuffle size={18} aria-hidden />
      {children}
    </button>
  );
}
