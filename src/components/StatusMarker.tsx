import { CheckCircle2, Clock } from 'lucide-react';
import type { PresentationStatus } from '../types';

interface StatusMarkerProps {
  status: PresentationStatus;
  verbose?: boolean;
}

export function StatusMarker({ status, verbose = false }: StatusMarkerProps) {
  if (status === 'Selesai') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>{verbose ? 'Sudah Dipresentasikan' : 'Selesai'}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-red-700 text-xs font-semibold whitespace-nowrap shrink-0">
      <Clock className="w-3.5 h-3.5 text-red-600 shrink-0" />
      <span>{verbose ? 'Belum Dipresentasikan' : 'Belum'}</span>
    </span>
  );
}
