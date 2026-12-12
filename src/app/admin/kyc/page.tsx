"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Loader2, RefreshCw, Search, X } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { adminApi, type KycSubmissionAdminOut } from "@/modules/admin/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

const STATUS_TABS = ["pending", "approved", "rejected", "all"] as const;

export default function AdminKycPage() {
  const [statusTab, setStatusTab] = useState<(typeof STATUS_TABS)[number]>("pending");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<KycSubmissionAdminOut[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const [selected, setSelected] = useState<KycSubmissionAdminOut | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listKyc({ status: statusTab, q: q.trim() || undefined, limit: 50, offset: 0 });
      setItems(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load KYC submissions"));
    } finally {
      setLoading(false);
    }
  }, [statusTab, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const inspect = async (id: string) => {
    setDetailLoading(true);
    setActionMsg(null);
    try {
      const full = await adminApi.getKyc(id);
      setSelected(full);
      setReviewNotes(full.review_notes || "");
      setRejectionReason(full.rejection_reason || "");
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : "Failed to load submission details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDecision = async (decision: "approved" | "rejected") => {
    if (!selected) return;
    if (decision === "rejected" && !rejectionReason.trim()) {
      setActionMsg("Enter a rejection reason before rejecting.");
      return;
    }
    setActionBusy(true);
    setActionMsg(null);
    try {
      const updated = await adminApi.reviewKyc(selected.id, {
        decision,
        review_notes: reviewNotes.trim() || undefined,
        rejection_reason: decision === "rejected" ? rejectionReason.trim() : undefined,
      });
      setSelected(updated);
      setActionMsg(`Submission ${decision}. User account updated and notified.`);
      await load();
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : "Review action failed.");
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <AdminShell
      title="KYC Verification Review"
      subtitle="Review user identity documents before unlocking live trading, exchange keys, and USDT deposits"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setStatusTab(t)}
                className={`rounded-[10px] px-3.5 py-2 text-xs font-semibold capitalize transition-colors ${
                  statusTab === t
                    ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search email, name, ID..."
                className="sp-input h-9 w-56 pl-8 pr-3 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Card title={`Submissions (${total})`}>
              {loading && <DataState state="loading" title="Loading KYC queue..." />}
              {!loading && error && <DataState state="failed" message={error.message} onRetry={() => void load()} />}
              {!loading && !error && items.length === 0 && (
                <DataState state="empty" title={`No ${statusTab} submissions`} />
              )}
              {!loading && !error && items.length > 0 && (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {items.map((item) => {
                    const active = selected?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void inspect(item.id)}
                        className={`flex w-full items-center justify-between gap-3 px-3 py-3 text-left text-xs transition-colors ${
                          active ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[var(--text-primary)]">{item.legal_full_name}</div>
                          <div className="sp-mono truncate text-[11px] text-[var(--text-muted)]">{item.user_email}</div>
                          <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                            {item.id_type.replace("_", " ").toUpperCase()} / {item.country_of_residence}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <Badge
                            tone={
                              item.status === "approved"
                                ? "success"
                                : item.status === "pending"
                                ? "warning"
                                : "danger"
                            }
                          >
                            {item.status}
                          </Badge>
                          <div className="sp-mono mt-1 text-[10px] text-[var(--text-muted)]">
                            {formatUtcDate(item.submitted_at)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-6">
            <Card title="Document Inspection" subtitle="Review identity evidence and record decision">
              {detailLoading && <DataState state="loading" title="Loading documents..." />}
              {!detailLoading && !selected && (
                <DataState state="empty" title="Select a submission from the queue to inspect" />
              )}
              {!detailLoading && selected && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                    <div>
                      <div className="text-sm font-bold text-[var(--text-primary)]">{selected.legal_full_name}</div>
                      <div className="sp-mono text-[11px] text-[var(--text-muted)]">{selected.user_email}</div>
                    </div>
                    <Badge
                      tone={
                        selected.status === "approved"
                          ? "success"
                          : selected.status === "pending"
                          ? "warning"
                          : "danger"
                      }
                    >
                      {selected.status.toUpperCase()}
                    </Badge>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <span className="text-[10px] uppercase text-[var(--text-muted)]">Date of Birth</span>
                      <div className="font-semibold">{selected.date_of_birth}</div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[var(--text-muted)]">Nationality</span>
                      <div className="font-semibold">{selected.nationality}</div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[var(--text-muted)]">ID Type / Number</span>
                      <div className="sp-mono font-semibold">
                        {selected.id_type.toUpperCase()} / {selected.id_number}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[var(--text-muted)]">Source of Funds</span>
                      <div className="font-semibold">{selected.source_of_funds}</div>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[10px] uppercase text-[var(--text-muted)]">Address</span>
                      <div className="font-semibold">
                        {selected.address_line}, {selected.city}, {selected.postal_code}, {selected.country_of_residence}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {selected.id_front_data && (
                      <a href={selected.id_front_data} target="_blank" rel="noreferrer" className="block space-y-1">
                        <span className="text-[10px] uppercase text-[var(--text-muted)]">ID Front</span>
                        <img
                          src={selected.id_front_data}
                          alt="ID Front"
                          className="h-28 w-full rounded-[10px] border border-[var(--border-subtle)] object-cover"
                        />
                      </a>
                    )}
                    {selected.id_back_data && (
                      <a href={selected.id_back_data} target="_blank" rel="noreferrer" className="block space-y-1">
                        <span className="text-[10px] uppercase text-[var(--text-muted)]">ID Back</span>
                        <img
                          src={selected.id_back_data}
                          alt="ID Back"
                          className="h-28 w-full rounded-[10px] border border-[var(--border-subtle)] object-cover"
                        />
                      </a>
                    )}
                    {selected.selfie_data && (
                      <a href={selected.selfie_data} target="_blank" rel="noreferrer" className="block space-y-1">
                        <span className="text-[10px] uppercase text-[var(--text-muted)]">Selfie</span>
                        <img
                          src={selected.selfie_data}
                          alt="Selfie"
                          className="h-28 w-full rounded-[10px] border border-[var(--border-subtle)] object-cover"
                        />
                      </a>
                    )}
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                    <label className="block space-y-1">
                      <span className="font-semibold text-[var(--text-secondary)]">Review Notes (Internal / User)</span>
                      <textarea
                        rows={2}
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                        placeholder="Optional verification notes..."
                        className="sp-input w-full px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-semibold text-[var(--text-secondary)]">
                        Rejection Reason (Required if rejecting)
                      </span>
                      <input
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g. Document blurry or expired"
                        className="sp-input h-9 w-full px-3 text-xs"
                      />
                    </label>
                  </div>

                  {actionMsg && (
                    <div className="rounded-[10px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-3 py-2 text-[var(--accent-text)]">
                      {actionMsg}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleDecision("approved")}
                      className="sp-btn-primary inline-flex h-10 items-center gap-1.5 px-4 text-xs"
                    >
                      {actionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      Approve KYC
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleDecision("rejected")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger)]/20"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject KYC
                    </button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
