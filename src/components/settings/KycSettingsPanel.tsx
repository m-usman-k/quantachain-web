"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, FileUp, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge, Card } from "@/components/ui/Primitives";
import { authApi, type KycStatusResponse } from "@/modules/auth/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

async function compressImageToDataUrl(file: File, maxDim = 1280, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format"));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function KycSettingsPanel({ onUpdated }: { onUpdated: () => Promise<void> }) {
  const [statusData, setStatusData] = useState<KycStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [legalFullName, setLegalFullName] = useState("");
  const [dob, setDob] = useState("");
  const [nationality, setNationality] = useState("");
  const [country, setCountry] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [idType, setIdType] = useState<"passport" | "national_id" | "drivers_license">("national_id");
  const [idNumber, setIdNumber] = useState("");
  const [sourceOfFunds, setSourceOfFunds] = useState("Salary / Employment");
  const [idFrontData, setIdFrontData] = useState<string>("");
  const [idBackData, setIdBackData] = useState<string>("");
  const [selfieData, setSelfieData] = useState<string>("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authApi.kycStatus();
      setStatusData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load KYC status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>, setter: (v: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file (PNG, JPG, or WEBP).");
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setter(dataUrl);
    } catch {
      setError("Could not process image. Try another file.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!idFrontData || !selfieData) {
      setError("Please upload both your ID front photo and a selfie.");
      return;
    }
    setSubmitting(true);
    try {
      await authApi.submitKyc({
        legal_full_name: legalFullName,
        date_of_birth: dob,
        nationality,
        country_of_residence: country,
        address_line: addressLine,
        city,
        postal_code: postalCode,
        id_type: idType,
        id_number: idNumber,
        id_front_data: idFrontData,
        id_back_data: idBackData || null,
        selfie_data: selfieData,
        source_of_funds: sourceOfFunds,
      });
      setSuccess("KYC submission sent for administrator review.");
      await Promise.all([load(), onUpdated()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "KYC submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const status = statusData?.kyc_status ?? "not_submitted";
  const latest = statusData?.latest_submission;

  return (
    <Card
      title="Identity Verification (KYC)"
      subtitle="Required before live trading, connecting exchange API keys, and USDT deposits"
    >
      {loading ? (
        <div className="flex items-center gap-2 py-6 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading verification status...
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-4">
            <div className="flex items-center gap-3">
              {status === "approved" && <ShieldCheck className="h-6 w-6 text-[var(--accent-text)]" />}
              {status === "pending" && <Clock className="h-6 w-6 text-[var(--warning)]" />}
              {status === "rejected" && <ShieldAlert className="h-6 w-6 text-[var(--danger)]" />}
              {status === "not_submitted" && <FileUp className="h-6 w-6 text-[var(--text-muted)]" />}
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">Verification Status</span>
                  <Badge
                    tone={
                      status === "approved"
                        ? "success"
                        : status === "pending"
                        ? "warning"
                        : status === "rejected"
                        ? "danger"
                        : "neutral"
                    }
                  >
                    {status === "not_submitted" ? "Not Submitted" : status.toUpperCase()}
                  </Badge>
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {status === "approved" &&
                    `Approved on ${formatUtcDate(statusData?.kyc_verified_at)}. Live trading and exchange keys are unlocked.`}
                  {status === "pending" &&
                    "Your documents are under administrator review. Live trading unlocks once approved."}
                  {status === "rejected" &&
                    (latest?.rejection_reason || "Submission rejected. Please update your details and resubmit.")}
                  {status === "not_submitted" &&
                    "Submit your legal identity documents for admin review to unlock live trading."}
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-2.5 text-[var(--danger)]">
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-[12px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 py-2.5 text-[var(--accent-text)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {success}
            </div>
          )}

          {latest && status !== "not_submitted" && (
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <span className="text-[10px] uppercase text-[var(--text-muted)]">Legal Name</span>
                  <div className="mt-0.5 font-semibold">{latest.legal_full_name}</div>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[var(--text-muted)]">Document</span>
                  <div className="mt-0.5 font-semibold">
                    {latest.id_type.replace("_", " ").toUpperCase()} ({latest.id_number})
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[var(--text-muted)]">Submitted</span>
                  <div className="sp-mono mt-0.5">{formatUtcDate(latest.submitted_at)}</div>
                </div>
              </div>
              {latest.review_notes && (
                <p className="mt-3 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)]">
                  Reviewer notes: {latest.review_notes}
                </p>
              )}
            </div>
          )}

          {(status === "not_submitted" || status === "rejected") && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Legal Full Name</span>
                  <input
                    required
                    value={legalFullName}
                    onChange={(e) => setLegalFullName(e.target.value)}
                    placeholder="As shown on ID"
                    className="sp-input h-10 w-full px-3 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Date of Birth</span>
                  <input
                    required
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="sp-input h-10 w-full px-3 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Nationality</span>
                  <input
                    required
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="e.g. Pakistan"
                    className="sp-input h-10 w-full px-3 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Country of Residence</span>
                  <input
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="e.g. Pakistan"
                    className="sp-input h-10 w-full px-3 text-xs"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[var(--text-secondary)]">Residential Address</span>
                  <input
                    required
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    placeholder="Street address, apartment or house number"
                    className="sp-input h-10 w-full px-3 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">City</span>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="sp-input h-10 w-full px-3 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Postal Code</span>
                  <input
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="sp-input h-10 w-full px-3 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Document Type</span>
                  <select
                    value={idType}
                    onChange={(e) => setIdType(e.target.value as "passport" | "national_id" | "drivers_license")}
                    className="sp-input h-10 w-full px-3 text-xs"
                  >
                    <option value="national_id">National ID Card</option>
                    <option value="passport">Passport</option>
                    <option value="drivers_license">Driver&apos;s License</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Document Number</span>
                  <input
                    required
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    placeholder="ID / Passport number"
                    className="sp-input h-10 w-full px-3 text-xs"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[var(--text-secondary)]">Source of Funds</span>
                  <select
                    value={sourceOfFunds}
                    onChange={(e) => setSourceOfFunds(e.target.value)}
                    className="sp-input h-10 w-full px-3 text-xs"
                  >
                    <option>Salary / Employment</option>
                    <option>Business Income</option>
                    <option>Savings / Investments</option>
                    <option>Freelance / Consulting</option>
                    <option>Other</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-rail)] p-4 text-center hover:border-[var(--accent-primary)]">
                  <span className="mb-1 font-semibold text-[var(--text-primary)]">ID Front *</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {idFrontData ? "Image ready (click to change)" : "Upload JPG / PNG"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleFile(e, setIdFrontData)}
                  />
                  {idFrontData && (
                    <img src={idFrontData} alt="ID front preview" className="mt-2 h-20 w-full rounded object-cover" />
                  )}
                </label>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-rail)] p-4 text-center hover:border-[var(--accent-primary)]">
                  <span className="mb-1 font-semibold text-[var(--text-primary)]">ID Back (Optional)</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {idBackData ? "Image ready (click to change)" : "Upload JPG / PNG"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleFile(e, setIdBackData)}
                  />
                  {idBackData && (
                    <img src={idBackData} alt="ID back preview" className="mt-2 h-20 w-full rounded object-cover" />
                  )}
                </label>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-rail)] p-4 text-center hover:border-[var(--accent-primary)]">
                  <span className="mb-1 font-semibold text-[var(--text-primary)]">Selfie *</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {selfieData ? "Image ready (click to change)" : "Clear face photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleFile(e, setSelfieData)}
                  />
                  {selfieData && (
                    <img src={selfieData} alt="Selfie preview" className="mt-2 h-20 w-full rounded object-cover" />
                  )}
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="sp-btn-primary inline-flex h-10 items-center gap-2 px-5 text-xs"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit for Admin Review
              </button>
            </form>
          )}
        </div>
      )}
    </Card>
  );
}
