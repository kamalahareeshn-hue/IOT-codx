import React from 'react';

interface IotCodxLogoProps {
  className?: string;
  showWordmark?: boolean;
}

export function IotCodxLogo({ className = '', showWordmark = true }: IotCodxLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="6"
          y="6"
          width="20"
          height="20"
          rx="4"
          fill="#0D111A"
          stroke="#00E5FF"
          strokeWidth="1.75"
        />
        <path
          d="M11 2V6M16 2V6M21 2V6M11 26V30M16 26V30M21 26V30M2 11H6M2 16H6M2 21H6M26 11H30M26 16H30M26 21H30"
          stroke="#8B5CF6"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M13.5 12.5L10.5 16L13.5 19.5M18.5 12.5L21.5 16L18.5 19.5"
          stroke="#00E5FF"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16" r="1.4" fill="#F1F5F9" />
      </svg>

      {showWordmark && (
        <div className="flex items-baseline gap-1.5">
          <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
            IOT <span className="text-[var(--accent-primary)]">Codx</span>
          </span>
          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono-code text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
            IDE
          </span>
        </div>
      )}
    </div>
  );
}
