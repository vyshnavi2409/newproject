'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Building2,
  School,
  Briefcase,
  UploadCloud,
  ShieldCheck,
  Search,
  UserCheck,
  ShoppingCart,
  BarChart3,
  UserCog,
  Settings,
  LogOut,
  Menu,
  X,
  Database,
  ReceiptText,
  Upload,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { apiFetch } from '@/lib/api';

interface NavItem {
  href: string;
  label: string;
  icon: any;
  permission?: string;
  badgeKey?: 'orders' | 'datasets';
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [{ href: '/', label: 'Dashboard', icon: LayoutDashboard, permission: 'master_db:read' }],
  },
  {
    title: 'Core Databases',
    items: [
      { href: '/students', label: 'Student Database', icon: GraduationCap, permission: 'master_db:read' },
      { href: '/hr', label: 'HR Database', icon: Users, permission: 'master_db:read' },
      { href: '/companies', label: 'Company Database', icon: Building2, permission: 'master_db:read' },
      { href: '/colleges', label: 'College Database', icon: School, permission: 'master_db:read' },
      { href: '/candidates', label: 'Candidates & Jobs', icon: Briefcase, permission: 'master_db:read' },
    ],
  },
  {
    title: 'Ingestion & Quality',
    items: [
      { href: '/imports', label: 'Import Management', icon: UploadCloud, permission: 'imports:manage' },
      { href: '/cleaning', label: 'Data Cleaning', icon: Sparkles, permission: 'imports:manage' },
      { href: '/quality', label: 'Data Verification', icon: ShieldCheck, permission: 'quality:verify' },
    ],
  },
  {
    title: 'Intelligence & Commerce',
    items: [
      { href: '/search', label: 'AI & Search Engine', icon: Search, permission: 'master_db:read' },
      { href: '/customers', label: 'Customer CRM', icon: UserCheck, permission: 'customers:manage' },
      { href: '/orders', label: 'Orders & Exports', icon: ShoppingCart, permission: 'orders:scope' },
      { href: '/analytics', label: 'Reports & Analytics', icon: BarChart3, permission: 'master_db:read' },
    ],
  },
  {
    title: 'Governance',
    items: [
      { href: '/users', label: 'User Management', icon: UserCog, permission: 'users:manage' },
      { href: '/settings', label: 'System Settings', icon: Settings, permission: 'taxonomy:manage' },
    ],
  },
];

const CUSTOMER_NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'My Workspace',
    items: [
      { href: '/portal', label: 'Overview', icon: LayoutDashboard },
      { href: '/portal/available', label: 'Available data', icon: Database },
      { href: '/portal/orders', label: 'My orders', icon: ReceiptText, badgeKey: 'orders' },
      { href: '/portal/datasets', label: 'My datasets', icon: Upload, badgeKey: 'datasets' },
      { href: '/portal/new', label: 'New request', icon: Plus },
    ],
  },
  {
    title: 'Account',
    items: [
      { href: '/portal/profile', label: 'Profile & access', icon: Users },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, hasPermission } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalQ, setGlobalQ] = useState('');
  const [globalResults, setGlobalResults] = useState<any>(null);
  const [customerCounts, setCustomerCounts] = useState<{ orders: number; datasets: number }>({
    orders: 0,
    datasets: 0,
  });

  useEffect(() => {
    if (user?.roleCode === 'customer') {
      apiFetch('/orders/my')
        .then((res) => {
          const ordersList = res.orders ?? [];
          const datasetsCount = ordersList.reduce((acc: number, o: any) => acc + (o.exports?.length ?? 0), 0);
          setCustomerCounts({ orders: ordersList.length, datasets: datasetsCount });
        })
        .catch(() => {});
    }
  }, [user?.roleCode, pathname]);

  const canAccessNav = (item: NavItem) => !item.permission || hasPermission(item.permission);
  const isPublicRoute = pathname === '/' || pathname === '/login' || pathname === '/signup';

  if (loading && !isPublicRoute) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-zinc-500">
        Loading DataIntel Platform...
      </div>
    );
  }

  if (!user) {
    return <>{children}</>;
  }

  const isCustomer = user.roleCode === 'customer';

  const handleLogout = async () => {
    await logout();
    if (typeof window !== 'undefined') {
      window.location.assign('/login');
      return;
    }
    router.replace('/login');
  };

  const handleGlobalSearch = async (val: string) => {
    setGlobalQ(val);
    if (val.trim().length < 2) {
      setGlobalResults(null);
      return;
    }
    try {
      const res = await apiFetch(`/analytics/global-search?q=${encodeURIComponent(val.trim())}`);
      setGlobalResults(res);
    } catch {
      setGlobalResults(null);
    }
  };

  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Fixed Architectural Light Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-200/80 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex items-center gap-2.5 border-b border-zinc-100 px-5 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B1926] text-white shadow-sm">
            <Database className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-zinc-900">DataIntel</div>
            <div className="text-[11px] font-medium text-zinc-400">Enterprise Data OS</div>
          </div>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {(isCustomer ? CUSTOMER_NAV_GROUPS : NAV_GROUPS).map((group) => {
            const visibleItems = isCustomer ? group.items : group.items.filter(canAccessNav);
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.title} className="space-y-1">
                <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {group.title}
                </div>
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  const badgeCount = item.badgeKey ? customerCounts[item.badgeKey] : null;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${active
                        ? 'border border-sky-200/80 bg-[#F0F9FF] font-semibold text-[#1B1926] shadow-sm'
                        : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900'
                        }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#0284C7]' : 'text-zinc-400'}`} />
                        <span>{item.label}</span>
                      </span>
                      {badgeCount !== null && (
                        <span className="rounded-full border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-600">
                          {badgeCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-zinc-200/80 bg-white/90 px-4 py-2.5 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-zinc-900 lg:hidden">
            <Database className="h-5 w-5 text-[#0284C7]" />
            <span>DataIntel</span>
          </div>

          {!isCustomer && (
            <div className="relative hidden w-full max-w-md lg:block">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
              <input
                value={globalQ}
                onChange={(e) => handleGlobalSearch(e.target.value)}
                placeholder="Global search across Students, HR, Companies, Colleges..."
                className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#0284C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/15"
              />
              {globalResults && (
                <div className="absolute left-0 right-0 z-40 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-xl space-y-1.5">
                  <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    <span>Quick Results</span>
                    <button onClick={() => setGlobalResults(null)} className="text-zinc-500 hover:text-zinc-800">Close</button>
                  </div>
                  {(globalResults.students ?? []).map((s: any) => (
                    <Link key={s.id} href="/students" onClick={() => setGlobalResults(null)} className="block rounded-lg px-2 py-1.5 hover:bg-[#F0F9FF]">
                      <span className="font-semibold text-[#0284C7]">[Student]</span> {s.fullName} <span className="text-zinc-400">({s.studentUid})</span>
                    </Link>
                  ))}
                  {(globalResults.hrContacts ?? []).map((h: any) => (
                    <Link key={h.id} href="/hr" onClick={() => setGlobalResults(null)} className="block rounded-lg px-2 py-1.5 hover:bg-zinc-50">
                      <span className="font-semibold text-emerald-600">[HR]</span> {h.fullName} — {h.company?.name}
                    </Link>
                  ))}
                  {(globalResults.companies ?? []).map((c: any) => (
                    <Link key={c.id} href="/companies" onClick={() => setGlobalResults(null)} className="block rounded-lg px-2 py-1.5 hover:bg-zinc-50">
                      <span className="font-semibold text-sky-600">[Company]</span> {c.name}
                    </Link>
                  ))}
                  {(globalResults.colleges ?? []).map((col: any) => (
                    <Link key={col.id} href="/colleges" onClick={() => setGlobalResults(null)} className="block rounded-lg px-2 py-1.5 hover:bg-zinc-50">
                      <span className="font-semibold text-amber-600">[College]</span> {col.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="ml-auto flex items-center gap-2 lg:gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Database Online
            </span>
            <div className="flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-[#F8FAFC] px-2.5 py-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[11px] font-semibold text-[#0369A1]">
                {initials || 'U'}
              </div>
              <div className="hidden min-w-0 leading-tight sm:block">
                <div className="max-w-[160px] truncate text-xs font-semibold text-zinc-900">{user.fullName}</div>
                <div className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  {user.roleCode === 'super_admin' ? 'Platform Admin' : 'Customer'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg border border-zinc-200 p-1.5 text-zinc-700 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-zinc-200 bg-white p-3 lg:hidden">
            <div className="grid grid-cols-2 gap-1.5">
              {(isCustomer ? CUSTOMER_NAV_GROUPS.flatMap((g) => g.items) : NAV_GROUPS.flatMap((g) => g.items))
                .filter((item) => isCustomer || canAccessNav(item))
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                    >
                      <Icon className="h-4 w-4 text-zinc-400" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
            </div>
            <button
              onClick={handleLogout}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        )}

        <main className="flex-1 p-5 md:p-7 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
