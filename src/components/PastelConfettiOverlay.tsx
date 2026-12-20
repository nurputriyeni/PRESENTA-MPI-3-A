import { Check } from 'lucide-react';

const CONFETTI_PIECES = [
  { left: '8%', delay: '0ms', color: 'bg-pink-400', shape: 'rounded-full w-2.5 h-2.5' },
  { left: '16%', delay: '120ms', color: 'bg-sky-400', shape: 'rounded-sm w-2 h-3' },
  { left: '25%', delay: '60ms', color: 'bg-amber-300', shape: 'rounded-full w-3 h-3' },
  { left: '34%', delay: '180ms', color: 'bg-violet-400', shape: 'rounded-sm w-2.5 h-2.5' },
  { left: '44%', delay: '90ms', color: 'bg-emerald-400', shape: 'rounded-full w-2 h-2' },
  { left: '54%', delay: '40ms', color: 'bg-rose-400', shape: 'rounded-sm w-2.5 h-2.5' },
  { left: '63%', delay: '150ms', color: 'bg-sky-300', shape: 'rounded-full w-3 h-3' },
  { left: '72%', delay: '70ms', color: 'bg-amber-400', shape: 'rounded-sm w-2 h-3' },
  { left: '81%', delay: '130ms', color: 'bg-violet-300', shape: 'rounded-full w-2.5 h-2.5' },
  { left: '90%', delay: '20ms', color: 'bg-emerald-300', shape: 'rounded-sm w-2.5 h-2.5' },
];

export function PastelConfettiBurst() {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-44 overflow-hidden"
      aria-hidden="true"
    >
      {CONFETTI_PIECES.map((piece, idx) => (
        <span
          key={idx}
          style={{ left: piece.left, animationDelay: piece.delay }}
          className={`absolute top-2 ${piece.color} ${piece.shape} animate-confetti-fall`}
        />
      ))}
    </div>
  );
}

interface ScheduleSuccessModalProps {
  visible: boolean;
  isEdit?: boolean;
  onClose: () => void;
}

export function ScheduleSuccessModal({ visible, isEdit, onClose }: ScheduleSuccessModalProps) {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-violet-950/25 backdrop-blur-[2px]"
      onClick={onClose}
      role="status"
      aria-live="polite"
    >
      <PastelConfettiBurst />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-white border-2 border-emerald-200 rounded-3xl p-7 max-w-sm w-full text-center pastel-card animate-presenta-bounce"
      >
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-200 animate-check-pop">
          <Check className="w-9 h-9 stroke-[3]" />
        </div>

        <h3 className="font-display text-xl font-extrabold text-slate-900">
          {isEdit ? 'Jadwal Berhasil Diperbarui!' : 'Jadwal Berhasil Ditambahkan'}
        </h3>
        <p className="text-xs font-medium text-slate-600 mt-1.5">
          Data presentasi & pengingat mahasiswa kelas MPI 3A sudah tersimpan ✨
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 px-5 py-2 rounded-2xl bg-gradient-to-r from-pink-500 to-violet-500 text-white text-xs font-bold hover:from-pink-600 hover:to-violet-600 shadow-sm"
        >
          Oke, Sip! 🌸
        </button>
      </div>
    </div>
  );
}
