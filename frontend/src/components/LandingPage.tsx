'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Database,
  ShieldCheck,
  Search,
  UploadCloud,
  Check,
  CheckCircle2,
  ArrowRight,
  Mail,
  Phone,
  MapPin,
  Send,
  Layers,
  GitMerge,
  FileSpreadsheet,
} from 'lucide-react';

const STRIP_PILLARS = [
  {
    icon: Layers,
    title: 'Unified data pathways',
    desc: 'Connect student profiles, colleges, companies & HR contacts in one relational core.',
  },
  {
    icon: UploadCloud,
    title: 'Flexible 10-step staging',
    desc: 'Ingest Excel, CSV, Google Sheets & WhatsApp exports with auto-mapping & repair.',
  },
  {
    icon: ShieldCheck,
    title: 'Verification at a glance',
    desc: 'Track format checks, DNS MX email lookups & field-level verification status.',
  },
  {
    icon: Search,
    title: 'Built for every query',
    desc: 'Translate plain English into inspectable AND/OR filters across 200k+ records.',
  },
];

const SHOWCASE_PILLARS = [
  {
    id: 'collect',
    title: 'Collect & Normalize',
    desc: 'Consolidate scattered campus rosters, placement sheets, and recruiter lists into clean, standardized master records.',
    cardTitle: 'Engineering Talent Batch',
    cardMeta: '3 colleges synced • Auto-mapped',
    rows: [
      { name: 'Academic Registry Sync', sub: 'GPREC Kurnool • CSE, ECE, IT', badge: 'Mapped', tone: 'text-violet-700 bg-violet-50 border-violet-200/80' },
      { name: 'Phone & Email Normalization', sub: 'E.164 format + lowercase domain', badge: 'Valid', tone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80' },
      { name: 'Skill & Branch Tagging', sub: 'Python, SQL, Java, Data Science', badge: 'Ready', tone: 'text-zinc-700 bg-zinc-100 border-zinc-200' },
    ],
  },
  {
    id: 'verify',
    title: 'Verify & Deduplicate',
    desc: 'Catch duplicates before commit, run automated DNS MX mail-server checks, and verify key contacts field by field.',
    cardTitle: 'Verification & Quality Queue',
    cardMeta: '5 steps • Automated + Human review',
    rows: [
      { name: 'DNS MX Domain Check', sub: 'Verified corporate HR mail exchangers', badge: 'Verified', tone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80' },
      { name: 'Fuzzy Company Deduplication', sub: 'pg_trgm similarity scan resolved', badge: 'Clean', tone: 'text-violet-700 bg-violet-50 border-violet-200/80' },
      { name: 'Suppression Compliance', sub: 'Opt-outs excluded from customer exports', badge: 'Protected', tone: 'text-zinc-700 bg-zinc-100 border-zinc-200' },
    ],
  },
  {
    id: 'deliver',
    title: 'Scope & Deliver',
    desc: 'Check exact matching record availability, select permitted columns, and release traceable datasets to isolated buyer portals.',
    cardTitle: 'Customer Dataset Package',
    cardMeta: 'DS-2026-010006 • XLSX + Metadata',
    rows: [
      { name: 'Verified CSE Cohort (AP)', sub: '1,000 rows • Approved columns only', badge: 'Fulfilled', tone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80' },
      { name: 'SHA-256 Integrity Checksum', sub: 'Dataset_Metadata audit sheet attached', badge: 'Signed', tone: 'text-violet-700 bg-violet-50 border-violet-200/80' },
      { name: 'Row-Level Buyer Isolation', sub: 'Accessible only inside Customer Portal', badge: 'Isolated', tone: 'text-zinc-700 bg-zinc-100 border-zinc-200' },
    ],
  },
];

function ScenicHorizonBackdrop({ subtle = false }: { subtle?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Painterly sky-to-lavender-to-meadow wash */}
      <div
        className="absolute inset-0"
        style={{
          background: subtle
            ? 'linear-gradient(180deg, #FFFFFF 0%, #F5F2FF 48%, #EEF4F0 85%, #FFFFFF 100%)'
            : 'linear-gradient(180deg, #FFFFFF 0%, #FAF8FF 22%, #EDE8FB 52%, #E8F2ED 78%, #F8FAFC 100%)',
        }}
      />
      {/* Soft radial sunlit glow */}
      <div
        className="absolute left-1/2 top-1/3 h-80 w-[44rem] -translate-x-1/2 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(254,243,199,0.55) 0%, rgba(221,214,254,0.35) 50%, rgba(255,255,255,0) 75%)' }}
      />
      {/* Soft misty ridge silhouettes */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-[72%] w-full opacity-90"
      >
        <defs>
          <linearGradient id="ridgeFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#E0E7FF" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="ridgeMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C7D2FE" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#E2E8F0" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="meadow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D9E8D8" stopOpacity="0.6" />
            <stop offset="50%" stopColor="#EAE6F9" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FDE8EE" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <path
          d="M0,210 C180,140 330,230 520,175 C720,118 890,195 1090,145 C1240,108 1350,150 1440,130 L1440,420 L0,420 Z"
          fill="url(#ridgeFar)"
        />
        <path
          d="M0,255 C210,195 420,275 660,220 C900,165 1120,255 1440,195 L1440,420 L0,420 Z"
          fill="url(#ridgeMid)"
        />
        <path
          d="M0,305 C320,265 620,330 960,290 C1180,265 1320,295 1440,280 L1440,420 L0,420 Z"
          fill="url(#meadow)"
        />
      </svg>
    </div>
  );
}

export function LandingPage() {
  const [activePillar, setActivePillar] = useState<'collect' | 'verify' | 'deliver'>('collect');
  const [contactForm, setContactForm] = useState({
    name: '',
    organization: '',
    email: '',
    message: '',
  });
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const selectedShowcase = SHOWCASE_PILLARS.find((p) => p.id === activePillar) ?? SHOWCASE_PILLARS[0];

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactSubmitted(true);
    setContactForm({ name: '', organization: '', email: '', message: '' });
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Minimal Architectural Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B1926] text-white shadow-sm">
              <Database className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold tracking-tight text-zinc-900">DataIntel</span>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-zinc-600 md:flex">
            <a href="#platform" className="transition hover:text-zinc-950">Product</a>
            <a href="#workflow" className="transition hover:text-zinc-950">Solutions</a>
            <a href="#roles" className="transition hover:text-zinc-950">Access</a>
            <a href="#contact" className="transition hover:text-zinc-950">Contact</a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 hover:text-zinc-900"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-[#1B1926] px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section with Atmospheric Scenic Backdrop + Floating Card */}
      <section className="relative overflow-hidden border-b border-zinc-200/80">
        <ScenicHorizonBackdrop />

        <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-20 lg:px-8 lg:pb-20">
          <h1 className="font-editorial mx-auto max-w-2xl text-4xl font-normal tracking-tight text-zinc-900 sm:text-6xl sm:leading-[1.06]">
            Verified talent &amp; HR data
            <span className="block text-zinc-500">that moves hiring forward</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-xs leading-relaxed text-zinc-600 sm:text-sm">
            Create clean institutional databases, verify emails and contacts continuously, and deliver custom datasets to isolated Customer Portals — all in one unified workspace.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B1926] px-6 py-3 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800"
            >
              Start as Customer <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/90 bg-white/90 px-5 py-3 text-xs font-medium text-zinc-800 shadow-sm backdrop-blur-sm transition hover:bg-white"
            >
              Sign In to Workspace
            </Link>
          </div>

          {/* Centered Floating Preview Card */}
          <div className="mx-auto mt-12 max-w-md rounded-2xl border border-zinc-200/80 bg-white/95 p-4 text-left shadow-[0_20px_50px_rgba(27,25,38,0.10)] backdrop-blur-md">
            <div className="relative h-28 overflow-hidden rounded-xl border border-zinc-200/70 bg-gradient-to-br from-[#F3EFFE] via-[#E8EEFF] to-[#E6F4EE] p-4">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-600">
                <span>Live Ecosystem Snapshot</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Synced
                </span>
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-zinc-900 tabular-nums">215,600+</span>
                <span className="text-xs text-zinc-600">unified records</span>
              </div>
            </div>

            <div className="mt-3.5 px-1">
              <div className="text-sm font-semibold text-zinc-900">Data Intelligence Hub</div>
              <div className="mt-0.5 text-[11px] text-zinc-500">
                Students, Colleges, Companies &amp; HR Verification
              </div>
              <div className="mt-3.5 flex items-center justify-between border-t border-zinc-100 pt-3">
                <div className="flex items-center gap-2 text-xs text-zinc-600">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#7C5CFC] text-[9px] font-bold text-[#7C5CFC]">
                    ✓
                  </span>
                  <span className="font-medium text-zinc-700">4-step pipeline</span>
                </div>
                <Link
                  href="/login"
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[11px] font-medium text-zinc-800 transition hover:bg-zinc-100"
                >
                  Open workspace
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Architectural Feature Strip */}
      <section id="platform" className="border-b border-zinc-200/80 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-zinc-200/80 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          {STRIP_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="p-6 lg:p-7">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                  <Icon className="h-3.5 w-3.5 text-[#7C5CFC]" />
                  <span>{item.title}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-500">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Split Editorial Showcase: Everything You Need */}
      <section id="workflow" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-editorial text-3xl font-normal tracking-tight text-zinc-900 sm:text-4xl">
            Everything you need.
            <span className="block text-zinc-500">All in one place</span>
          </h2>
          <p className="mx-auto mt-2.5 max-w-md text-xs text-zinc-500">
            Three operational pillars. One unified, auditable workspace.
          </p>
        </div>

        <div className="mt-12 grid items-stretch gap-0 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white lg:grid-cols-12">
          {/* Left Interactive Pillar Stack */}
          <div className="divide-y divide-zinc-200/80 border-b border-zinc-200/80 lg:col-span-5 lg:border-b-0 lg:border-r">
            {SHOWCASE_PILLARS.map((pillar) => {
              const active = pillar.id === activePillar;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => setActivePillar(pillar.id as any)}
                  className={`block w-full p-6 text-left transition ${
                    active ? 'bg-[#FAF8FF]' : 'bg-white hover:bg-zinc-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-zinc-900">{pillar.title}</span>
                    {active && <span className="h-2 w-2 rounded-full bg-[#7C5CFC]" />}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">{pillar.desc}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-[#7C5CFC]">
                    Preview workflow <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Scenic Backdrop + Workspace Card Preview */}
          <div className="relative flex items-center justify-center p-8 lg:col-span-7 lg:p-12">
            <ScenicHorizonBackdrop subtle />
            <div className="relative w-full max-w-md rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_14px_40px_rgba(27,25,38,0.08)]">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                  <FileSpreadsheet className="h-4 w-4 text-[#7C5CFC]" />
                  <span>{selectedShowcase.cardTitle}</span>
                </div>
                <span className="text-[11px] text-zinc-400">{selectedShowcase.cardMeta}</span>
              </div>

              <div className="mt-3 space-y-2.5">
                {selectedShowcase.rows.map((r) => (
                  <div
                    key={r.name}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/70 bg-zinc-50/60 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-medium text-zinc-900">{r.name}</div>
                      <div className="text-[11px] text-zinc-500">{r.sub}</div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${r.tone}`}>
                      {r.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two Clear Portals Section (Inspired by the 2-Column Bordered Comparison Table) */}
      <section id="roles" className="border-t border-zinc-200/80 bg-white py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-editorial text-3xl font-normal tracking-tight text-zinc-900 sm:text-4xl">
              Built for teams &amp; buyers.
              <span className="block text-zinc-500">Two focused workspaces</span>
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-xs text-zinc-500">
              Clean separation between internal data governance and external customer dataset ordering.
            </p>
          </div>

          <div className="mt-12 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white">
            <div className="grid divide-y divide-zinc-200/80 md:grid-cols-2 md:divide-x md:divide-y-0">
              {/* Customer Portal Card */}
              <div className="flex flex-col justify-between p-8">
                <div>
                  <div className="text-sm font-semibold text-zinc-900">Customer Portal</div>
                  <p className="mt-1 text-xs text-zinc-500">
                    For recruiters, colleges &amp; enterprises ordering verified datasets.
                  </p>
                  <div className="mt-5 font-editorial text-3xl font-normal text-zinc-900">
                    Self-Service <span className="font-sans text-xs text-zinc-400">/ isolated RLS</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-xs text-zinc-600">
                    {[
                      'Instant organization Sign Up',
                      'Submit custom dataset requests (+ New request)',
                      'Track order scoping, quotes & payment status',
                      'Download verified XLSX / CSV with SHA-256 checksums',
                      'Strict PostgreSQL Row-Level Security isolation',
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#7C5CFC]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-7">
                  <Link
                    href="/signup"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50"
                  >
                    Create Customer Account <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Platform Admin Card with Lavender Accent Top Border */}
              <div className="flex flex-col justify-between border-t-2 border-t-[#7C5CFC] bg-[#FAF8FF]/45 p-8 md:border-t-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-zinc-900">Platform Admin</span>
                    <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#7C5CFC]">
                      Full Governance
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    For internal data operations, verification, CRM &amp; approvals.
                  </p>
                  <div className="mt-5 font-editorial text-3xl font-normal text-zinc-900">
                    All-in-One <span className="font-sans text-xs text-zinc-400">/ unified console</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-xs text-zinc-600">
                    {[
                      'Manage Students, HR, Companies, Colleges & Candidates',
                      '10-step Excel, CSV, Google Sheets & WhatsApp imports',
                      'DNS MX verification, field audits & fuzzy deduplication',
                      'AI Natural-Language Filter Translator + saved queries',
                      'Approve customer orders, customize columns & export',
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#7C5CFC]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-7">
                  <Link
                    href="/login"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B1926] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
                  >
                    Sign In to Admin Workspace <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Bottom Attached Strip inside the Card */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200/80 bg-zinc-50/70 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[#7C5CFC]">
                  <GitMerge className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-zinc-900">Need a bespoke institutional dataset?</div>
                  <div className="text-[11px] text-zinc-500">Request custom cohorts or enterprise API integrations directly below.</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/signup"
                  className="rounded-lg bg-[#1B1926] px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800"
                >
                  Sign Up Free
                </Link>
                <a
                  href="#contact"
                  className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Contact Sales
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Atmospheric Bottom CTA Band */}
      <section className="relative overflow-hidden border-y border-zinc-200/80 py-20 text-center">
        <ScenicHorizonBackdrop subtle />
        <div className="relative mx-auto max-w-2xl px-4 sm:px-6">
          <h2 className="font-editorial text-3xl font-normal tracking-tight text-zinc-900 sm:text-4xl">
            Build a smarter way to manage data
          </h2>
          <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-zinc-600">
            Keep every record clean, verified, traceable, and ready for controlled customer delivery.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/signup"
              className="rounded-xl bg-[#1B1926] px-5 py-2.5 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800"
            >
              Get started
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* Contact Us Section */}
      <section id="contact" className="bg-white py-16">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7C5CFC]">Contact Us</div>
            <h2 className="font-editorial text-3xl font-normal tracking-tight text-zinc-900">
              Let&apos;s scope your next verified dataset
            </h2>
            <p className="text-xs leading-relaxed text-zinc-600">
              Reach out for custom campus placement rosters, corporate HR directories, or dedicated onboarding—or sign up above to submit requests straight in the Customer Portal.
            </p>
            <div className="space-y-3 pt-2 text-xs text-zinc-600">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#7C5CFC]" />
                <span>support@dataintel.local</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#7C5CFC]" />
                <span>+91 80 4120 8800 (Mon–Fri, 9:00 AM – 6:30 PM IST)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[#7C5CFC]" />
                <span>Hyderabad &amp; Bengaluru, India</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleContactSubmit} className="exec-card space-y-3.5 p-6">
              <div className="text-sm font-semibold text-zinc-900">Send an Inquiry</div>
              {contactSubmitted && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Thank you! Your inquiry has been received. You can also create a Customer account anytime for instant order tracking.</span>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">Full Name</label>
                  <input
                    required
                    placeholder="Priya Sharma"
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    className="exec-input w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">Organization</label>
                  <input
                    required
                    placeholder="Acme Talent Solutions"
                    value={contactForm.organization}
                    onChange={(e) => setContactForm({ ...contactForm, organization: e.target.value })}
                    className="exec-input w-full"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Work Email</label>
                <input
                  required
                  type="email"
                  placeholder="name@company.com"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="exec-input w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Dataset Requirement or Question</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Tell us about the student branches, HR cities, or custom domains you need..."
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  className="exec-input w-full"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B1926] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800"
                >
                  <Send className="h-3.5 w-3.5" /> Send Message
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Clean 4-Column Architectural Footer */}
      <footer className="border-t border-zinc-200/80 bg-[#FAFAFC]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1B1926] text-white">
                  <Database className="h-3.5 w-3.5" />
                </div>
                <span className="text-sm font-semibold text-zinc-900">DataIntel</span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-500">
                Centralized Data Intelligence, Verification &amp; Controlled Distribution.
              </p>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Product</div>
              <ul className="mt-3 space-y-2 text-xs text-zinc-600">
                <li><a href="#platform" className="hover:text-zinc-950">Features</a></li>
                <li><a href="#workflow" className="hover:text-zinc-950">Pipeline</a></li>
                <li><a href="#roles" className="hover:text-zinc-950">Workspaces</a></li>
              </ul>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Databases</div>
              <ul className="mt-3 space-y-2 text-xs text-zinc-600">
                <li>Students &amp; Colleges</li>
                <li>Companies &amp; HR Leads</li>
                <li>Candidates &amp; Openings</li>
                <li>Custom JSONB Domains</li>
              </ul>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Get Started</div>
              <ul className="mt-3 space-y-2 text-xs text-zinc-600">
                <li><Link href="/login" className="font-medium text-zinc-900 hover:underline">Sign In</Link></li>
                <li><Link href="/signup" className="font-medium text-[#7C5CFC] hover:underline">Sign Up (Customer)</Link></li>
                <li><a href="#contact" className="hover:text-zinc-950">Contact Us</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200/80 pt-6 text-xs text-zinc-400">
            <div>© {new Date().getFullYear()} DataIntel Platform. All rights reserved.</div>
            <div>PostgreSQL 18 • Prisma ORM • Row-Level Security</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
