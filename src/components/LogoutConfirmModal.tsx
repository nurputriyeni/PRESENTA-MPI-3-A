import { useEffect } from 'react';
import { LogOut, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  visible: boolean;
  isAdmin: boolean;
  userLabel: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({
  visible,
  isAdmin,
  userLabel,
  loading = false,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, loading, onCancel]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-sm bg-white border-2 border-pink-200 rounded-3xl p-6 pastel-card animate-pop-in relative text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          aria-label="Tutup konfirmasi keluar"
          className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-pink-600 hover:bg-pink-50 transition-colors disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-pink-100 via-rose-100 to-amber-100 border border-pink-200 flex items-center justify-center text-pink-600 shadow-sm mb-4">
          <LogOut className="w-7 h-7" />
        </div>

        <h2
          id="logout-modal-title"
          className="font-display text-xl font-extrabold text-slate-900"
        >
          Yakin mau keluar?
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
          Kamu sedang masuk sebagai{' '}
          <strong className="text-pink-700">
            {isAdmin ? 'Sekretaris Kelas' : userLabel}
          </strong>
          . Tenang ya, semua data 20 mahasiswa, 11 jadwal, absensi, dan notifikasi tetap tersimpan aman!
        </p>

        <div className="grid grid-cols-2 gap-2.5 mt-6">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="py-2.5 px-4 rounded-2xl border border-violet-200 bg-violet-50 text-sm font-bold text-violet-800 hover:bg-violet-100 transition-all disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-400 text-white text-sm font-bold hover:from-pink-600 hover:to-rose-500 shadow-sm shadow-pink-200 transition-all disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
            <span>{loading ? 'Keluar...' : 'Ya, Keluar'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
