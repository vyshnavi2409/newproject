'use client';

import React, { useEffect, useState } from 'react';
import { X, History, ShieldCheck, Share2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VerificationBadge } from './VerificationBadge';

interface TraceabilityModalProps {
  entityType: 'student' | 'hr_contact' | 'company';
  entityId: string | null;
  title?: string;
  onClose: () => void;
}

export function TraceabilityModal({ entityType, entityId, title, onClose }: TraceabilityModalProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!entityId) return;
    setLoading(true);
    apiFetch(`/exports/traceability/${entityType}/${entityId}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [entityType, entityId]);

  if (!entityId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-zinc-950/35 backdrop-blur-sm">
      <div className="h-full w-full max-w-xl overflow-y-auto border-l border-zinc-200/80 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200/80 pb-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-zinc-900">Record Lineage & Traceability</h2>
            <p className="mt-0.5 text-xs text-zinc-500">{title || `${entityType} • ${entityId}`}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <div className="py-12 text-center text-sm text-zinc-500">Loading provenance & export logs...</div>
        )}

        {!loading && data && (
          <div className="mt-5 space-y-6">
            <section>
              <h3 className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <History className="h-3.5 w-3.5 text-[#7C5CFC]" /> Source Provenance ({data.sources?.length ?? 0})
              </h3>
              <div className="space-y-2">
                {(data.sources ?? []).map((s: any) => (
                  <div key={s.id} className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3 text-xs">
                    <div className="flex items-center justify-between font-medium text-zinc-900">
                      <span>{s.source?.name} ({s.source?.sourceType})</span>
                      <span className="tabular-nums text-[11px] text-zinc-500">
                        {new Date(s.collectedAt).toLocaleString()}
                      </span>
                    </div>
                    {s.importBatch && (
                      <div className="mt-1 text-zinc-600">
                        Batch: {s.importBatch.fileName} ({s.importBatch.fileFormat})
                      </div>
                    )}
                    {s.importedBy && (
                      <div className="mt-0.5 text-zinc-500">Imported by: {s.importedBy.fullName}</div>
                    )}
                  </div>
                ))}
                {data.sources?.length === 0 && (
                  <p className="rounded-lg border border-dashed border-zinc-200 p-3 text-xs text-zinc-400">
                    No provenance entries logged.
                  </p>
                )}
              </div>
            </section>

            <section>
              <h3 className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Field-Level Verification ({data.fieldVerifications?.length ?? 0})
              </h3>
              <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200/80 bg-white">
                {(data.fieldVerifications ?? []).map((fv: any) => (
                  <div key={fv.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="font-medium text-zinc-800">{fv.fieldName}</span>
                      {fv.verificationMethod && (
                        <span className="ml-2 text-zinc-400">({fv.verificationMethod})</span>
                      )}
                    </div>
                    <VerificationBadge status={fv.verificationStatus} />
                  </div>
                ))}
                {data.fieldVerifications?.length === 0 && (
                  <p className="p-3 text-xs text-zinc-400">No field-level verifications recorded yet.</p>
                )}
              </div>
            </section>

            <section>
              <h3 className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <Share2 className="h-3.5 w-3.5 text-[#7C5CFC]" /> Customer Export & Sharing History ({data.exportHistory?.length ?? 0})
              </h3>
              <div className="space-y-2">
                {(data.exportHistory ?? []).map((ex: any, idx: number) => (
                  <div key={idx} className="rounded-lg border border-zinc-200/80 bg-white p-3 text-xs">
                    <div className="flex items-center justify-between font-medium text-zinc-900">
                      <span>{ex.customer?.organizationName} ({ex.customer?.customerUid})</span>
                      <span className="rounded-full border border-violet-200/80 bg-[#FAF8FF] px-2 py-0.5 font-mono text-[11px] text-[#5B3DF5]">
                        {ex.datasetUid}
                      </span>
                    </div>
                    <div className="mt-1 text-zinc-600">
                      Order {ex.orderUid} • Version {ex.versionNumber} • Format: {ex.exportFormat.toUpperCase()}
                    </div>
                    <div className="mt-1 text-zinc-500">
                      Shared fields: {Object.keys(ex.exportedFieldsSnapshot || {}).join(', ')}
                    </div>
                  </div>
                ))}
                {data.exportHistory?.length === 0 && (
                  <p className="rounded-lg border border-dashed border-zinc-200 p-3 text-xs text-zinc-400">
                    Never exported to any customer yet.
                  </p>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
