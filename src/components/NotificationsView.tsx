import { useState } from 'react';
import { Bell, BellOff, BellRing, Check, CheckCircle2, Send } from 'lucide-react';
import { api } from '../api';
import type { NotifikasiItem } from '../types';
import { formatDateTimeIso, formatTanggalSingkat } from '../utils/format';

interface NotificationsViewProps {
  isAdmin: boolean;
  notifications: NotifikasiItem[];
  onRefresh: () => Promise<void>;
}

const REMINDER_OPTIONS = [
  { id: 'h1', label: '1 Hari Sebelum', minutesBefore: 24 * 60 },
  { id: 'j1', label: '1 Jam Sebelum', minutesBefore: 60 },
  { id: 'm30', label: '30 Menit Sebelum', minutesBefore: 30 },
  { id: 'm15', label: '15 Menit Sebelum', minutesBefore: 15 },
];

export function NotificationsView({ isAdmin, notifications, onRefresh }: NotificationsViewProps) {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    supported ? Notification.permission : 'denied'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(['h1', 'j1']);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function requestDevicePermission() {
    setError('');
    setFeedback('');
    if (!supported) {
      setError('Browser atau perangkat ini tidak mendukung notifikasi web.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        setFeedback('Izin notifikasi perangkat berhasil diaktifkan.');
      } else if (result === 'denied') {
        setError('Izin notifikasi ditolak di pengaturan browser.');
      }
    } catch {
      setError('Gagal meminta izin notifikasi perangkat.');
    }
  }

  function sendTestDeviceNotification() {
    setError('');
    setFeedback('');
    if (!supported || permission !== 'granted') {
      setError('Aktifkan izin notifikasi perangkat terlebih dahulu.');
      return;
    }
    try {
      new Notification('PRESENTA — Uji Pengingat Presentasi', {
        body: 'Notifikasi pengingat jadwal presentasi kelas aktif pada perangkat ini.',
      });
      setFeedback('Notifikasi uji coba dikirim ke perangkat Anda.');
    } catch {
      setError('Perangkat memblokir pengiriman notifikasi uji coba.');
    }
  }

  function toggleOffset(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSavePreferences() {
    setError('');
    setFeedback('');
    const offsets = REMINDER_OPTIONS.filter((opt) => selectedIds.includes(opt.id)).map((opt) => ({
      label: opt.label,
      minutesBefore: opt.minutesBefore,
    }));

    setSaving(true);
    try {
      await api.saveReminderSettings(offsets);
      await onRefresh();
      setFeedback('Pengaturan waktu pengingat diperbarui untuk semua jadwal mendatang.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan pengingat.');
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkRead(id: number) {
    try {
      await api.updateNotifikasiStatus(id, 'Dibaca');
      await onRefresh();
    } catch {
      // ignore silently
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Notifikasi Pengingat Presentasi</h1>
        <p className="text-sm text-slate-500 mt-1">
          Kelola izin notifikasi perangkat dan jadwal pengingat sebelum waktu presentasi berlangsung.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-sm">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Device Permission Panel */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="font-display text-base font-bold text-slate-900">Izin Notifikasi Perangkat</h2>
              {permission === 'granted' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Aktif</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <BellOff className="w-4 h-4 text-slate-400" />
                  <span>{permission === 'denied' ? 'Ditolak' : 'Belum Diaktifkan'}</span>
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              {supported
                ? 'Notifikasi hanya dapat dikirim apabila Anda telah login, memberikan izin notifikasi pada browser, dan perangkat mendukung fitur notifikasi.'
                : 'Browser ini tidak mendukung Web Notification API.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {permission !== 'granted' && supported && (
              <button
                type="button"
                onClick={requestDevicePermission}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                <span>Izinkan Notifikasi Perangkat</span>
              </button>
            )}
            <button
              type="button"
              onClick={sendTestDeviceNotification}
              disabled={!supported || permission !== 'granted'}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Uji Notifikasi Perangkat</span>
            </button>
          </div>
        </section>

        {/* Reminder Time Preferences (for students) */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-bold text-slate-900 mb-1">Pengaturan Waktu Pengingat</h2>
          <p className="text-xs text-slate-500 mb-4">
            {isAdmin
              ? 'Secara default, sistem menjadwalkan pengingat H-1 Hari dan H-1 Jam untuk seluruh anggota kelompok pada jadwal yang berstatus Belum.'
              : 'Pilih kapan pengingat dijadwalkan sebelum jadwal presentasi kelompok Anda dimulai.'}
          </p>

          {!isAdmin && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
                {REMINDER_OPTIONS.map((opt) => {
                  const checked = selectedIds.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center gap-3 p-3 rounded-lg border text-sm cursor-pointer transition-colors ${
                        checked
                          ? 'border-blue-600 bg-blue-50/60 text-slate-900 font-medium'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          checked ? 'bg-blue-700 border-blue-700 text-white' : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOffset(opt.id)}
                        className="sr-only"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSavePreferences}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 transition-colors"
              >
                {saving ? 'Menyimpan...' : 'Simpan Pengaturan Pengingat'}
              </button>
            </>
          )}
        </section>
      </div>

      {/* Notification Queue & History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-slate-600" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Daftar Pengingat Terjadwal ({notifications.length})
            </h2>
          </div>
        </div>

        {notifications.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada pengingat presentasi yang tercatat.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {notifications.map((n) => (
              <div
                key={n.notifikasi_id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-semibold text-slate-800">{n.jenis_pengingat}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{formatDateTimeIso(n.waktu_kirim)}</span>
                    {isAdmin && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{n.nama_mahasiswa}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900 truncate">{n.materi}</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {n.nama_mata_kuliah} · {n.nama_kelompok} · Jadwal {formatTanggalSingkat(n.tanggal)} ({n.waktu_mulai})
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs font-semibold ${
                      n.status_kirim === 'Terkirim'
                        ? 'text-emerald-700'
                        : n.status_kirim === 'Dibaca'
                        ? 'text-slate-500'
                        : n.status_kirim === 'Dibatalkan'
                        ? 'text-slate-400'
                        : 'text-blue-700'
                    }`}
                  >
                    {n.status_kirim}
                  </span>
                  {n.status_kirim === 'Terkirim' && !isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.notifikasi_id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
