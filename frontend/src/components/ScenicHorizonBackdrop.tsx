'use client';

import React from 'react';

export function ScenicHorizonBackdrop({ subtle = false }: { subtle?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none bg-white"
    >
      <img
        src="/images/hero-waves.jpg"
        alt=""
        className={`h-full w-full scale-[1.05] object-cover object-center ${
          subtle ? 'opacity-65' : 'opacity-95'
        }`}
      />
      <div
        className="absolute inset-0"
        style={{
          background: subtle
            ? 'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.68) 45%, rgba(255,255,255,0.85) 100%)'
            : 'linear-gradient(180deg, #FFFFFF 0%, rgba(255,255,255,0.82) 24%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0.88) 100%)',
        }}
      />
    </div>
  );
}
