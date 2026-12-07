'use client';

import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ email: '', fullName: '', password: '', roleCode: 'super_admin', customerId: '' });

  const load = async () => {
    const [u, r, c] = await Promise.all([
      apiFetch('/auth/users'),
      apiFetch('/auth/roles'),
      apiFetch('/customers').catch(() => ({ customers: [] })),
    ]);
    setUsers(u.users ?? []);
    setRoles(r.roles ?? []);
    const custs = c.customers ?? [];
    setCustomers(custs);
    if (!form.customerId && custs.length > 0) {
      setForm((prev) => ({ ...prev, customerId: custs[0].id }));
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/auth/users', {
      method: 'POST',
      body: JSON.stringify({
        email: form.email,
        fullName: form.fullName,
        password: form.password,
        roleCode: form.roleCode,
        customerId: form.roleCode === 'customer' ? form.customerId || null : null,
      }),
    });
    setShowAdd(false);
    setForm({ email: '', fullName: '', password: '', roleCode: 'super_admin', customerId: customers[0]?.id ?? '' });
    load();
  };

  const toggleActive = async (u: any) => {
    await apiFetch(`/auth/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">User Management & RBAC Matrix</h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Two-role access governance: Platform Admins manage all operations and Customers access only their isolated portal.
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} className="exec-btn-primary inline-flex items-center gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Add User
        </button>
      </div>

      <div className="exec-table-wrap">
        <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
          <thead>
            <tr>
              <th className="exec-th">Name</th>
              <th className="exec-th">Email</th>
              <th className="exec-th">Role</th>
              <th className="exec-th">Linked Customer</th>
              <th className="exec-th">Status</th>
              <th className="exec-th">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-zinc-50/70">
                <td className="exec-td font-medium text-zinc-900">{u.fullName}</td>
                <td className="exec-td text-zinc-600">{u.email}</td>
                <td className="exec-td">
                  <span className="rounded-full border border-violet-200/80 bg-[#FAF8FF] px-2.5 py-0.5 text-[11px] font-medium text-[#5B3DF5]">
                    {u.role?.name}
                  </span>
                </td>
                <td className="exec-td text-zinc-600">{u.customer?.organizationName || 'Platform Team'}</td>
                <td className="exec-td">
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    u.isActive ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700' : 'border-zinc-200 bg-zinc-100 text-zinc-500'
                  }`}>
                    {u.isActive ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td className="exec-td">
                  <button onClick={() => toggleActive(u)} className="font-medium text-[#7C5CFC] hover:underline">
                    {u.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {roles.map((r) => (
          <div key={r.id} className="exec-card p-5 text-xs">
            <div className="font-semibold text-zinc-900">{r.name} ({r.code})</div>
            <p className="mt-1 text-zinc-500">{r.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(r.permissions ?? []).map((rp: any) => (
                <span key={rp.permissionId} className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] text-zinc-700">
                  {rp.permission?.code}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Create Platform User</h2>
            <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="exec-input" />
            <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="exec-input" />
            <input required type="password" placeholder="Password (min 8 chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="exec-input" />
            <select value={form.roleCode} onChange={(e) => setForm({ ...form, roleCode: e.target.value })} className="exec-input">
              <option value="super_admin">Platform Admin</option>
              <option value="customer">Customer</option>
            </select>
            {form.roleCode === 'customer' && (
              <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="exec-input">
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.organizationName} ({c.customerUid})</option>
                ))}
              </select>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Create User</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
