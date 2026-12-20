import { CheckCircle2, Clock } from 'lucide-react';
import type { PresentationStatus } from '../types';

interface StatusMarkerProps {
  status: PresentationStatus;
  verbose?: boolean;
}

export function StatusMarker({ status, verbose = false }: StatusMarkerProps) {
  if (status === 'Selesai') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-emerald-300 bg-emerald-100/90 text-emerald-900 text-xs font-semibold whitespace-nowrap shrink-0 shadow-xs">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>{verbose ? 'Sudah Dipresentasikan' : 'Selesai'}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-rose-300 bg-rose-100/90 text-rose-900 text-xs font-semibold whitespace-nowrap shrink-0 shadow-xs">
      <Clock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
      <span>{verbose ? 'Belum Dipresentasikan' : 'Belum'}</span>
    </span>
  );
}
