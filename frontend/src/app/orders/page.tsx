'use client';

import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Plus, CheckCircle } from 'lucide-react';
import { apiFetch, getDownloadUrl } from '@/lib/api';

const STUDENT_EXPORT_COLS = ['studentUid', 'fullName', 'college', 'city', 'district', 'state', 'branch', 'currentYearOfStudy', 'graduationYear', 'cgpa', 'email', 'mobile', 'skills'];
const HR_EXPORT_COLS = ['hrUid', 'fullName', 'designation', 'department', 'company', 'industry', 'companyCategory', 'location', 'officialEmail', 'professionalPhone', 'linkedinUrl', 'hiringRoles'];

export default function OrdersAndExportsPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [exportsList, setExportsList] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [exportModalOrder, setExportModalOrder] = useState<any>(null);
  const [exportFormat, setExportFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [exportCols, setExportCols] = useState<string[]>([]);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState('');
  const [form, setForm] = useState({
    customerId: '',
    requirementTitle: '',
    requirementDescription: '',
    targetEntityType: 'student',
    requestedCount: 1000,
    filterState: 'Andhra Pradesh',
    filterBranch: 'CSE',
    selectedCols: ['studentUid', 'fullName', 'college', 'branch', 'graduationYear', 'email', 'mobile', 'skills'],
  });

  const load = async () => {
    const [o, c, e] = await Promise.all([
      apiFetch('/orders'),
      apiFetch('/customers').catch(() => ({ customers: [] })),
      apiFetch('/exports').catch(() => ({ exports: [] })),
    ]);
    setOrders(o.orders ?? []);
    setCustomers(c.customers ?? []);
    if (!form.customerId && c.customers?.length) setForm((f) => ({ ...f, customerId: c.customers[0].id }));
    setExportsList(e.exports ?? []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const toggleCreateCol = (col: string) => {
    setForm((f) => ({
      ...f,
      selectedCols: f.selectedCols.includes(col)
        ? f.selectedCols.filter((c) => c !== col)
        : [...f.selectedCols, col],
    }));
  };

  const createAndScopeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await apiFetch('/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerId: form.customerId,
        requirementTitle: form.requirementTitle,
        requirementDescription: form.requirementDescription,
        targetEntityType: form.targetEntityType,
        requestedCount: Number(form.requestedCount),
      }),
    });
    const orderId = created.order.id;
    const conds: any[] = [];
    if (form.targetEntityType === 'student') {
      if (form.filterState) conds.push({ field: 'state', op: 'eq', value: form.filterState });
      if (form.filterBranch) conds.push({ field: 'branch', op: 'eq', value: form.filterBranch });
    } else {
      if (form.filterState) conds.push({ field: 'city', op: 'eq', value: form.filterState });
    }
    await apiFetch(`/orders/${orderId}/scope`, {
      method: 'POST',
      body: JSON.stringify({
        filterCriteriaJson: { logic: 'AND', conditions: conds },
        approvedColumns: form.selectedCols.length ? form.selectedCols : (form.targetEntityType === 'hr_contact' ? HR_EXPORT_COLS : STUDENT_EXPORT_COLS),
      }),
    });
    setShowCreate(false);
    load();
  };

  const quoteOrder = async (orderId: string) => {
    await apiFetch(`/orders/${orderId}/quote`, { method: 'PATCH', body: JSON.stringify({ quotedAmount: 25000 }) });
    load();
  };

  const approveAndPay = async (orderId: string) => {
    await apiFetch(`/orders/${orderId}/payment`, { method: 'PATCH', body: JSON.stringify({ paymentStatus: 'paid' }) });
    await apiFetch(`/orders/${orderId}/approve`, { method: 'POST', body: JSON.stringify({}) });
    load();
  };

  const openExportDialog = (order: any) => {
    setExportModalOrder(order);
    setExportError('');
    setExportCols(order.approvedColumns?.length ? order.approvedColumns : (order.targetEntityType === 'hr_contact' ? HR_EXPORT_COLS : STUDENT_EXPORT_COLS));
    setExportFormat('xlsx');
  };

  const runGenerateExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exportModalOrder || exportBusy) return;
    setExportBusy(true);
    setExportError('');
    try {
      await apiFetch('/exports/generate', {
        method: 'POST',
        body: JSON.stringify({
          orderId: exportModalOrder.id,
          exportFormat,
          selectedColumns: exportCols,
        }),
      });
      setExportModalOrder(null);
      await load();
    } catch (err: any) {
      setExportError(err.message || 'Export generation failed');
    } finally {
      setExportBusy(false);
    }
  };

  const availablePoolCols = form.targetEntityType === 'hr_contact' ? HR_EXPORT_COLS : STUDENT_EXPORT_COLS;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">
            Order Management & Controlled Dataset Exports
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Scope requirements, check availability, quote, approve, customize export columns & generate traceable datasets.
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="exec-btn-primary inline-flex items-center gap-1.5">
          <Plus className="h-3.5 w-3.5" /> New Customer Order
        </button>
      </div>

      <div className="exec-table-wrap">
        <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
          <thead>
            <tr>
              <th className="exec-th">Order ID</th>
              <th className="exec-th">Customer</th>
              <th className="exec-th">Requirement</th>
              <th className="exec-th">Requested / Available / Shared</th>
              <th className="exec-th">Payment / Status</th>
              <th className="exec-th">Workflow Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-zinc-50/70">
                <td className="exec-td font-mono text-[11px] text-zinc-500">{o.orderUid}</td>
                <td className="exec-td font-medium text-zinc-900">{o.customer?.organizationName}</td>
                <td className="exec-td">
                  <div className="font-medium text-zinc-900">{o.requirementTitle}</div>
                  <div className="text-[11px] uppercase text-zinc-400">{o.targetEntityType}</div>
                </td>
                <td className="exec-td tabular-nums text-zinc-600">
                  {o.requestedCount.toLocaleString()} / <b className="text-zinc-900">{o.availableCount.toLocaleString()}</b> / <span className="font-medium text-emerald-700">{o.sharedCount.toLocaleString()}</span>
                </td>
                <td className="exec-td">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium uppercase text-zinc-600">
                      {o.paymentStatus}
                    </span>
                    <span className="rounded-full border border-sky-200/80 bg-[#F0F9FF] px-2 py-0.5 text-[10px] font-medium uppercase text-[#0369A1]">
                      {o.orderStatus}
                    </span>
                  </div>
                </td>
                <td className="exec-td">
                  <div className="flex flex-wrap gap-1.5">
                    {o.orderStatus === 'scoping' && (
                      <button onClick={() => quoteOrder(o.id)} className="exec-btn-secondary py-1 text-[11px]">Quote ₹25k</button>
                    )}
                    {o.orderStatus !== 'approved' && o.orderStatus !== 'fulfilled' && (
                      <button onClick={() => approveAndPay(o.id)} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700">
                        <CheckCircle className="h-3 w-3" /> Mark Paid & Approve
                      </button>
                    )}
                    {(o.orderStatus === 'approved' || o.orderStatus === 'fulfilled') && (
                      <button onClick={() => openExportDialog(o)} className="inline-flex items-center gap-1 rounded-md bg-[#1B1926] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-800">
                        <FileSpreadsheet className="h-3 w-3" /> Configure & Export
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={6} className="py-10 text-center text-xs text-zinc-400">No orders created yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Export History */}
      <div className="exec-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-900">Dataset Export History & Checksums</h2>
        <div className="exec-table-wrap">
          <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
            <thead>
              <tr>
                <th className="exec-th">Dataset ID</th>
                <th className="exec-th">Order & Customer</th>
                <th className="exec-th">Records</th>
                <th className="exec-th">Approved Fields</th>
                <th className="exec-th">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {exportsList.map((ex) => (
                <tr key={ex.id} className="hover:bg-zinc-50/70">
                  <td className="exec-td font-mono text-[11px] font-medium text-[#0369A1]">{ex.datasetUid} (v{ex.versionNumber})</td>
                  <td className="exec-td text-zinc-700">{ex.order?.orderUid} • {ex.order?.customer?.organizationName}</td>
                  <td className="exec-td font-semibold tabular-nums text-zinc-900">{ex.recordCount.toLocaleString()}</td>
                  <td className="exec-td text-[11px] text-zinc-500">{(ex.approvedFields ?? []).join(', ')}</td>
                  <td className="exec-td">
                    <a href={getDownloadUrl(`/exports/${ex.id}/download`)} className="inline-flex items-center gap-1 font-medium text-[#0284C7] hover:underline">
                      <Download className="h-3.5 w-3.5" /> {ex.exportFormat.toUpperCase()}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom Column Export Modal */}
      {exportModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={runGenerateExport} className="w-full max-w-md space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Configure Dataset Export ({exportModalOrder.orderUid})</h2>
            <p className="text-xs text-zinc-500 tabular-nums">
              Available matching approved records: <b className="text-zinc-900">{exportModalOrder.availableCount.toLocaleString()}</b> • Requested cap: <b className="text-zinc-900">{exportModalOrder.requestedCount.toLocaleString()}</b>
            </p>
            {exportError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {exportError}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">Format</label>
              <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value as any)} className="exec-input">
                <option value="xlsx">Excel (.xlsx with Dataset_Metadata sheet)</option>
                <option value="csv">CSV (.csv)</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">Select Approved Columns to Export</label>
              <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50/50 p-2.5">
                {(exportModalOrder.targetEntityType === 'hr_contact' ? HR_EXPORT_COLS : STUDENT_EXPORT_COLS).map((col) => (
                  <label key={col} className="flex items-center gap-1.5 text-xs text-zinc-700">
                    <input
                      type="checkbox"
                      checked={exportCols.includes(col)}
                      onChange={() => setExportCols((prev) => prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col])}
                    />
                    {col}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setExportModalOrder(null)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" disabled={exportCols.length === 0 || exportBusy} className="exec-btn-primary disabled:opacity-50">
                {exportBusy ? 'Generating...' : 'Generate & Log Export'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={createAndScopeOrder} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Create & Scope Customer Order</h2>
            <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="exec-input">
              {customers.map((c) => <option key={c.id} value={c.id}>{c.organizationName}</option>)}
            </select>
            <input required placeholder="Requirement Title" value={form.requirementTitle} onChange={(e) => setForm({ ...form, requirementTitle: e.target.value })} className="exec-input" />
            <textarea required placeholder="Requirement Description" value={form.requirementDescription} onChange={(e) => setForm({ ...form, requirementDescription: e.target.value })} className="exec-input" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.targetEntityType} onChange={(e) => { const t = e.target.value; setForm({ ...form, targetEntityType: t, selectedCols: t === 'hr_contact' ? HR_EXPORT_COLS.slice(0, 8) : STUDENT_EXPORT_COLS.slice(0, 8) }); }} className="exec-input">
                <option value="student">Students</option>
                <option value="hr_contact">HR Contacts</option>
              </select>
              <input type="number" placeholder="Requested Count" value={form.requestedCount} onChange={(e) => setForm({ ...form, requestedCount: Number(e.target.value) })} className="exec-input" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder={form.targetEntityType === 'student' ? 'State (e.g. Andhra Pradesh)' : 'City (e.g. Hyderabad)'} value={form.filterState} onChange={(e) => setForm({ ...form, filterState: e.target.value })} className="exec-input" />
              {form.targetEntityType === 'student' && (
                <input placeholder="Branch (e.g. CSE)" value={form.filterBranch} onChange={(e) => setForm({ ...form, filterBranch: e.target.value })} className="exec-input" />
              )}
            </div>
            <div>
              <div className="mb-1 text-xs font-medium text-zinc-700">Permitted Export Columns:</div>
              <div className="grid max-h-28 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50/50 p-2">
                {availablePoolCols.map((col) => (
                  <label key={col} className="flex items-center gap-1.5 text-[11px] text-zinc-700">
                    <input type="checkbox" checked={form.selectedCols.includes(col)} onChange={() => toggleCreateCol(col)} />
                    {col}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Create & Check Count</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
