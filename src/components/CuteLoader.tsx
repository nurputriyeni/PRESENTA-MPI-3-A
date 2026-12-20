import { BookOpen, Sparkles } from 'lucide-react';

interface CuteLoaderProps {
  message?: string;
  subtitle?: string;
  compact?: boolean;
}

export function CuteLoader({
  message = 'Sebentar ya, lagi memuat...',
  subtitle = 'Menyiapkan jadwal kelas MPI 3A',
  compact = false,
}: CuteLoaderProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-10 px-4' : 'py-16 px-6'
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="relative w-16 h-16 flex items-center justify-center mb-4">
        <span className="absolute inset-0 rounded-full border-4 border-pink-200 border-t-violet-500 border-r-sky-400 animate-spin-slow" />
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-pink-100 via-violet-100 to-sky-100 border border-pink-200 flex items-center justify-center shadow-sm animate-bounce">
          <BookOpen className="w-5 h-5 text-violet-700" />
        </div>
        <span className="absolute -top-1 -right-1 text-amber-400 animate-pulse" aria-hidden="true">
          <Sparkles className="w-4 h-4" />
        </span>
      </div>

      <p className="font-display text-sm sm:text-base font-extrabold text-violet-950">{message}</p>
      {subtitle && <p className="text-xs font-medium text-pink-700 mt-1">{subtitle}</p>}
    </div>
  );
}
