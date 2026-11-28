import React from 'react';
import { Info } from 'lucide-react';

// Shown on screens with simulated rivals so nobody mistakes them for real online players.
export const PracticeNotice = ({ className = '' }: { className?: string }) => (
  <div role="note" className={`flex items-start gap-2.5 rounded-xl border border-line bg-accent-soft px-3 py-2.5 text-[14px] text-ink ${className}`}>
    <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
    <p>
      <span className="font-semibold">Offline practice.</span> Other players here are simulated. Your own scores are real and saved on this device.
    </p>
  </div>
);
