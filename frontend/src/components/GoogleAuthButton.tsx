'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export function GoogleAuthButton({ label = 'Continue with Google' }: { label?: string }) {
  const [status, setStatus] = useState<{ enabled: boolean; redirectFlowEnabled: boolean } | null>(null);
  const [showConfigTip, setShowConfigTip] = useState(false);

  useEffect(() => {
    apiFetch<{ enabled: boolean; redirectFlowEnabled: boolean }>('/auth/google/status')
      .then(setStatus)
      .catch(() => setStatus({ enabled: false, redirectFlowEnabled: false }));
  }, []);

  const handleClick = () => {
    if (status?.redirectFlowEnabled) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('dataintel_token');
      }
      window.location.href = '/api/v1/auth/google/start';
      return;
    }
    setShowConfigTip((prev) => !prev);
  };

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={handleClick}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.21-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28a12 12 0 0 0 0 10.76l4-3.1Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77Z"
          />
        </svg>
        <span>{label}</span>
      </button>

      {showConfigTip && (
        <div className="rounded-xl border border-violet-200/80 bg-[#FAF8FF] p-3 text-[11px] leading-relaxed text-zinc-600">
          <div className="font-semibold text-zinc-900">Google OAuth Ready to Activate</div>
          <p className="mt-1">
            Add <code className="rounded bg-white px-1 py-0.5 text-[10px] text-zinc-800">GOOGLE_CLIENT_ID</code> and{' '}
            <code className="rounded bg-white px-1 py-0.5 text-[10px] text-zinc-800">GOOGLE_CLIENT_SECRET</code> in{' '}
            <code className="rounded bg-white px-1 py-0.5 text-[10px] text-zinc-800">backend/.env</code> with redirect URI{' '}
            <code className="rounded bg-white px-1 py-0.5 text-[10px] text-zinc-800">http://localhost:3000/api/v1/auth/google/callback</code>, then restart the backend.
          </p>
        </div>
      )}
    </div>
  );
}
