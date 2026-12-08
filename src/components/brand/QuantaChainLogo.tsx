"use client";

import React, { useId } from "react";

export function QuantaChainMark({
  size = 32,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const bgId = `qc-bg-${uid}`;
  const ringId = `qc-ring-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1A3229" />
          <stop offset="100%" stopColor="#0C1713" />
        </linearGradient>
        <linearGradient id={ringId} x1="8" y1="7" x2="33" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="48%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>

      {/* Tactile squircle base matching Simpleprog material edge */}
      <rect x="1" y="1" width="38" height="38" rx="11" fill={`url(#${bgId})`} />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10.5"
        stroke="#6EE7B7"
        strokeOpacity="0.24"
        strokeWidth="1"
      />

      {/* Geometric hexagonal Quantum-Q outer ring */}
      <path
        d="M20 7.5L30.5 13.5V25.5L20 31.5L9.5 25.5V13.5L20 7.5Z"
        stroke={`url(#${ringId})`}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Inner chain-link diamond */}
      <path
        d="M20 14.2L25.2 19.5L20 24.8L14.8 19.5L20 14.2Z"
        stroke="#6EE7B7"
        strokeWidth="1.9"
        strokeLinejoin="round"
        fill="#34D399"
        fillOpacity="0.16"
      />

      {/* Precision Q-tail diagonal slash */}
      <path
        d="M22.8 22.3L31.5 31"
        stroke={`url(#${ringId})`}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function QuantaChainLogo({
  size = 30,
  showWordmark = true,
  className = "",
}: {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <QuantaChainMark size={size} className="shrink-0" />
      {showWordmark && (
        <span className="sp-logo text-lg text-[var(--text-primary)]">quantachain</span>
      )}
    </span>
  );
}
