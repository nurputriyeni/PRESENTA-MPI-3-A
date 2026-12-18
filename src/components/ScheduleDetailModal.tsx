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
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-jadwal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-lg">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
              <span className="font-mono-tabular font-medium text-slate-700">{jadwal.kode_mata_kuliah}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{jadwal.nama_mata_kuliah}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700">{jadwal.nama_kelompok}</span>
            </div>
            <h2 id="detail-jadwal-title" className="font-display text-xl font-bold text-slate-900 leading-snug">
              {jadwal.materi}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail jadwal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-500 mb-1">Status Pelaksanaan</p>
              <StatusMarker status={jadwal.status} verbose />
            </div>

            {isAdmin && onToggleStatus && (
              <button
                type="button"
                onClick={() => onToggleStatus(jadwal, nextStatus)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  jadwal.status === 'Belum'
                    ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                    : 'bg-white text-red-700 border-red-300 hover:bg-red-50'
                }`}
              >
                {jadwal.status === 'Belum' ? 'Tandai Sudah Selesai' : 'Kembalikan ke Belum'}
              </button>
            )}
          </div>

          {/* Date & Time Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>Tanggal Presentasi</span>
              </div>
              <p className="text-sm font-semibold text-slate-900">{formatTanggalIndonesia(jadwal.tanggal)}</p>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Waktu Presentasi</span>
              </div>
              <p className="text-sm font-semibold text-slate-900 font-mono-tabular">
                {jadwal.waktu_mulai} – {jadwal.waktu_selesai} WIB
              </p>
            </div>
          </div>

          {/* Keterangan / Urutan */}
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Keterangan & Urutan Presentasi</span>
            </div>
            <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              {jadwal.keterangan || 'Tidak ada keterangan tambahan.'}
            </p>
          </div>

          {/* Anggota Kelompok */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Users className="w-3.5 h-3.5" />
                <span>Anggota {jadwal.nama_kelompok} ({jadwal.anggota.length} mahasiswa)</span>
              </div>
            </div>

            {jadwal.anggota.length === 0 ? (
              <p className="text-sm text-slate-500 italic">Belum ada anggota terdaftar pada kelompok ini.</p>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {jadwal.anggota.map((m) => (
                  <div key={m.mahasiswa_id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <span className="font-medium text-slate-900">{m.nama}</span>
                    <span className="text-xs text-slate-500 font-mono-tabular">
                      {m.nim} · {m.kelas}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {isAdmin ? (
            <div className="flex items-center gap-2.5">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(jadwal)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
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
                      className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors"
                    >
                      Ya, Hapus Jadwal
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                ))}
            </div>
          ) : (
            <span className="text-xs text-slate-500">Data dikelola oleh Sekretaris Kelas.</span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
