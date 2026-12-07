'use client';

const STATUS_STYLES: Record<string, { pill: string; dot: string; label: string }> = {
  unverified: { pill: 'bg-zinc-100 text-zinc-700 border-zinc-200', dot: 'bg-zinc-400', label: 'Unverified' },
  format_validated: { pill: 'bg-sky-50 text-sky-700 border-sky-200/80', dot: 'bg-sky-500', label: 'Format Validated' },
  contact_verified: { pill: 'bg-[#FAF8FF] text-[#5B3DF5] border-violet-200/80', dot: 'bg-[#7C5CFC]', label: 'Contact Verified' },
  source_verified: { pill: 'bg-teal-50 text-teal-700 border-teal-200/80', dot: 'bg-teal-500', label: 'Source Verified' },
  fully_verified: { pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80', dot: 'bg-emerald-500', label: 'Fully Verified' },
  needs_review: { pill: 'bg-amber-50 text-amber-800 border-amber-200/80', dot: 'bg-amber-500', label: 'Needs Review' },
  inactive: { pill: 'bg-zinc-100 text-zinc-600 border-zinc-200', dot: 'bg-zinc-400', label: 'Inactive' },
  rejected: { pill: 'bg-rose-50 text-rose-700 border-rose-200/80', dot: 'bg-rose-500', label: 'Rejected' },
  approved_all: { pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80', dot: 'bg-emerald-500', label: 'Approved (All)' },
  approved_restricted: { pill: 'bg-amber-50 text-amber-700 border-amber-200/80', dot: 'bg-amber-500', label: 'Approved (Restricted)' },
  internal_only: { pill: 'bg-zinc-100 text-zinc-700 border-zinc-200', dot: 'bg-zinc-400', label: 'Internal Only' },
  blocked: { pill: 'bg-rose-50 text-rose-700 border-rose-200/80', dot: 'bg-rose-500', label: 'Blocked' },
};

export function VerificationBadge({ status }: { status?: string | null }) {
  const key = status || 'unverified';
  const cfg = STATUS_STYLES[key] || { pill: 'bg-zinc-100 text-zinc-700 border-zinc-200', dot: 'bg-zinc-400', label: key };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${cfg.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
