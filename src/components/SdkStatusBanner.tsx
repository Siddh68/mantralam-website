import React, { useEffect, useState } from 'react';
import { getAeonzap } from '../lib/aeonzap';
import type { SdkStatus } from '../lib/aeonzap';
import { Info } from 'lucide-react';

export const SdkStatusBanner: React.FC = () => {
  const [status, setStatus] = useState<SdkStatus | null>(null);

  useEffect(() => {
    getAeonzap().then(({ status }) => {
      setStatus({ ...status });
    });
  }, []);

  if (!status) return null;

  return (
    <div className="w-full bg-neutral-900 border-b border-neutral-800 text-[11px] py-1.5 px-4 font-mono text-neutral-300 flex flex-wrap items-center justify-between gap-2 z-40">
      <div className="flex items-center gap-2">
        <span className="flex h-2 w-2 relative">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${status.loaded ? 'bg-amber-400' : 'bg-red-400'}`} />
          <span className={`relative inline-flex rounded-full h-2 w-2 ${status.loaded ? 'bg-amber-500' : 'bg-red-500'}`} />
        </span>
        <span className="font-semibold text-neutral-100">Aeonzap SDK v1.81.0</span>
        <span className="text-neutral-500">|</span>
        <span className="text-neutral-400">Store: <strong className="text-neutral-200">mahaveerdecorworld</strong></span>
        <span className="text-neutral-500">|</span>
        <span className="text-neutral-400">Slug: <code className="text-amber-300">mahaveerdecorworld</code></span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-neutral-400">
          <Info className="w-3.5 h-3.5 text-amber-400" />
          <span>Origin Status:</span>
          <span className="text-neutral-200 bg-neutral-800 px-1.5 py-0.5 rounded border border-neutral-700">
            {status.isLive ? 'LIVE CONNECTED' : 'LOCAL VERIFIED FALLBACK (Awaiting Test Origin)'}
          </span>
        </div>
      </div>
    </div>
  );
};
