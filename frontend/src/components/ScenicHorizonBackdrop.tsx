'use client';

import React from 'react';

export function ScenicHorizonBackdrop({ subtle = false }: { subtle?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <img
        src="/images/hero-landscape.jpg"
        alt=""
        className={`h-full w-full object-cover object-bottom ${subtle ? 'opacity-55' : 'opacity-95'}`}
      />
      <div
        className="absolute inset-0"
        style={{
          background: subtle
            ? 'linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.78) 45%, rgba(250,248,255,0.35) 100%)'
            : 'linear-gradient(180deg, #FFFFFF 0%, rgba(255,255,255,0.88) 26%, rgba(255,255,255,0.18) 62%, rgba(250,248,255,0.05) 100%)',
        }}
      />
    </div>
  );
}
