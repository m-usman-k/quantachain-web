"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth, type AuthResponse } from "@/lib/auth-context";
import { Card, DataState } from "@/components/ui/Primitives";

function OAuthCallbackInner() {
  const params = useParams<{ provider: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { applyAuthResponse } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const provider = params?.provider;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    if (!provider || !code || !state) {
      setError("Missing OAuth authorization code or state parameter.");
      return;
    }

    (async () => {
      try {
        const res = await apiClient.get<AuthResponse>(
          `/auth/oauth/${encodeURIComponent(provider)}/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`,
          { skipAuth: true }
        );
        applyAuthResponse(res);
        router.replace("/");
      } catch (err) {
        setError(err instanceof Error ? err.message : "OAuth sign-in failed.");
      }
    })();
  }, [params, searchParams, applyAuthResponse, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="w-full max-w-md">
        <Card title="Completing OAuth Sign-In" subtitle="Exchanging authorization code with backend">
          {error ? (
            <DataState state="failed" title="OAuth callback failed" message={error} onRetry={() => router.push("/auth/login")} />
          ) : (
            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
              <span>Verifying session…</span>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs">Loading OAuth callback…</div>}>
      <OAuthCallbackInner />
    </Suspense>
  );
}
