"use client";

import React from "react";
import { DataState } from "@/components/ui/Primitives";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-lg">
        <DataState
          state="failed"
          title="Unexpected application error"
          message={error.message || "An unexpected client error occurred."}
          onRetry={reset}
        />
      </div>
    </div>
  );
}
