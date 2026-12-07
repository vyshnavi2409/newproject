'use client';

import React from 'react';

export function ScenicHorizonBackdrop({ subtle = false }: { subtle?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <div
        className="absolute inset-0"
        style={{
          background: subtle
            ? 'linear-gradient(180deg, #FFFFFF 0%, #F5F2FF 48%, #EEF4F0 85%, #FFFFFF 100%)'
            : 'linear-gradient(180deg, #FFFFFF 0%, #FAF8FF 22%, #EDE8FB 52%, #E8F2ED 78%, #FAF9FE 100%)',
        }}
      />
      <div
        className="absolute left-1/2 top-1/3 h-80 w-[44rem] -translate-x-1/2 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(254,243,199,0.55) 0%, rgba(221,214,254,0.35) 50%, rgba(255,255,255,0) 75%)',
        }}
      />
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
