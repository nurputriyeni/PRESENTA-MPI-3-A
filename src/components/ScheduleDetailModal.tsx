import { useState } from 'react';
import { Calendar, Clock, Edit3, FileText, Trash2, Users, X } from 'lucide-react';
import type { JadwalPresentasi, PresentationStatus } from '../types';
import { formatTanggalIndonesia } from '../utils/format';
import { StatusMarker } from './StatusMarker';

interface ScheduleDetailModalProps {
  jadwal: JadwalPresentasi | null;
  isAdmin: boolean;
  onClose: () => void;
  onEdit?: (jadwal: JadwalPresentasi) => void;
  onDelete?: (jadwal: JadwalPresentasi) => void;
  onToggleStatus?: (jadwal: JadwalPresentasi, nextStatus: PresentationStatus) => void;
}

export function ScheduleDetailModal({
  jadwal,
  isAdmin,
  onClose,
  onEdit,
  onDelete,
  onToggleStatus,
}: ScheduleDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!jadwal) return null;

  const nextStatus: PresentationStatus = jadwal.status === 'Belum' ? 'Selesai' : 'Belum';

  return (
    <div
      className="fixed inset-0 z-50 bg-violet-950/35 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-jadwal-title"
    >
      <div className="bg-white border-2 border-pink-200 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto pastel-card">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-pink-200 bg-gradient-to-r from-pink-50 via-violet-50 to-sky-50">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 mb-1.5">
              <span className="font-mono-tabular font-bold text-pink-900 bg-pink-100 border border-pink-200 px-2 py-0.5 rounded-lg">
                {jadwal.kode_mata_kuliah}
              </span>
              <span className="truncate font-semibold text-violet-900">{jadwal.nama_mata_kuliah}</span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-sky-900 bg-sky-100 border border-sky-200 px-2 py-0.5 rounded-lg">
                {jadwal.nama_kelompok}
              </span>
            </div>
            <h2 id="detail-jadwal-title" className="font-display text-xl font-extrabold text-slate-900 leading-snug">
              {jadwal.materi}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail jadwal"
            className="p-2 rounded-2xl bg-white border border-pink-200 text-pink-700 hover:bg-pink-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-pink-100">
            <div>
              <p className="text-xs font-bold text-slate-600 mb-1.5">Status Pelaksanaan</p>
              <StatusMarker status={jadwal.status} verbose />
            </div>

            {isAdmin && onToggleStatus && (
              <button
                type="button"
                onClick={() => onToggleStatus(jadwal, nextStatus)}
                className={`px-4 py-2 rounded-2xl text-xs font-bold border-2 transition-colors whitespace-nowrap ${
                  jadwal.status === 'Belum'
                    ? 'bg-emerald-500 text-white border-emerald-500 hover:bg-emerald-600 shadow-sm'
                    : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-50'
                }`}
              >
                {jadwal.status === 'Belum' ? 'Tandai Sudah Selesai ✅' : 'Kembalikan ke Belum'}
              </button>
            )}
          </div>

          {/* Date & Time Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-pink-50/80 border border-pink-200">
              <div className="flex items-center gap-2 text-xs font-bold text-pink-900 mb-1">
                <Calendar className="w-3.5 h-3.5 text-pink-600" />
                <span>Tanggal Presentasi</span>
              </div>
              <p className="text-sm font-bold text-slate-900">{formatTanggalIndonesia(jadwal.tanggal)}</p>
            </div>

            <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-900 mb-1">
                <Clock className="w-3.5 h-3.5 text-sky-600" />
                <span>Waktu Presentasi</span>
              </div>
              <p className="text-sm font-bold text-slate-900 font-mono-tabular">
                {jadwal.waktu_mulai} – {jadwal.waktu_selesai} WIB
              </p>
            </div>
          </div>

          {/* Keterangan / Urutan */}
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-violet-900 mb-1.5">
              <FileText className="w-3.5 h-3.5 text-violet-600" />
              <span>Keterangan & Urutan Presentasi</span>
            </div>
            <p className="text-sm text-slate-800 bg-violet-50/70 border border-violet-200 rounded-2xl p-3.5">
              {jadwal.keterangan || 'Tidak ada keterangan tambahan.'}
            </p>
          </div>

          {/* Anggota Kelompok */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                <span>Anggota {jadwal.nama_kelompok} ({jadwal.anggota.length} mahasiswa)</span>
              </div>
            </div>

            {jadwal.anggota.length === 0 ? (
              <p className="text-sm text-slate-500 italic">Belum ada anggota terdaftar pada kelompok ini.</p>
            ) : (
              <div className="border-2 border-emerald-200 rounded-2xl divide-y divide-emerald-100 overflow-hidden bg-emerald-50/40">
                {jadwal.anggota.map((m) => (
                  <div key={m.mahasiswa_id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <span className="font-semibold text-slate-900">{m.nama}</span>
                    <span className="text-xs text-emerald-800 font-mono-tabular font-medium">
                      {m.nim} · {m.kelas}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gradient-to-r from-pink-50/70 via-violet-50/60 to-sky-50/70 border-t border-pink-200 flex flex-wrap items-center justify-between gap-3">
          {isAdmin ? (
            <div className="flex items-center gap-2.5">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(jadwal)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-violet-300 bg-white text-violet-900 text-xs font-bold hover:bg-violet-50 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5 text-violet-600" />
                  <span>Edit Jadwal</span>
                </button>
              )}
              {onDelete &&
                (confirmDelete ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onDelete(jadwal);
                      }}
                      className="px-3 py-2 rounded-2xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors"
                    >
                      Ya, Hapus Jadwal
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-2 rounded-2xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-rose-200 bg-white text-rose-700 text-xs font-bold hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                ))}
            </div>
          ) : (
            <span className="text-xs font-medium text-slate-600">Data dikelola oleh Sekretaris Kelas.</span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-2xl bg-gradient-to-r from-violet-500 to-pink-500 text-white text-xs font-bold hover:from-violet-600 hover:to-pink-600 transition-colors shadow-sm"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
