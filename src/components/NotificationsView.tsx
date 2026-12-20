import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  Eye,
  Send,
  Users,
} from 'lucide-react';
import { api } from '../api';
import type { NotifikasiItem } from '../types';
import { formatDateTimeIso, formatTanggalSingkat } from '../utils/format';
import {
  getNotifBody,
  getNotifKindEmoji,
  getNotifStatusLabel,
  getNotifTitle,
  isNotifUnread,
} from '../utils/notificationFormat';

interface NotificationsViewProps {
  isAdmin: boolean;
  notifications: NotifikasiItem[];
  onRefresh: () => Promise<void>;
  onViewSchedule?: (jadwalId: number, notif: NotifikasiItem) => void;
}

const REMINDER_OPTIONS = [
  { id: 'h1', label: 'H-1 Presentasi (Besok ada presentasi)', minutesBefore: 24 * 60 },
  { id: 'hari-h', label: 'Hari H Dimulai (Presentasi dimulai sekarang)', minutesBefore: 0 },
  { id: 'j1', label: '1 Jam Sebelum', minutesBefore: 60 },
  { id: 'm30', label: '30 Menit Sebelum', minutesBefore: 30 },
];

type FilterTab = 'all' | 'unread' | 'read' | 'scheduled';

export function NotificationsView({
  isAdmin,
  notifications,
  onRefresh,
  onViewSchedule,
}: NotificationsViewProps) {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    supported ? Notification.permission : 'denied'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(['h1', 'hari-h']);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [saving, setSaving] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const unreadCount = useMemo(() => notifications.filter(isNotifUnread).length, [notifications]);
  const readCount = useMemo(
    () => notifications.filter((n) => n.status_kirim === 'Dibaca').length,
    [notifications]
  );
  const scheduledCount = useMemo(
    () => notifications.filter((n) => n.status_kirim === 'Terjadwal').length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (filterTab === 'unread') return notifications.filter(isNotifUnread);
    if (filterTab === 'read') return notifications.filter((n) => n.status_kirim === 'Dibaca');
    if (filterTab === 'scheduled') return notifications.filter((n) => n.status_kirim === 'Terjadwal');
    return notifications;
  }, [notifications, filterTab]);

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
        setFeedback('Izin notifikasi browser berhasil diaktifkan! Pengingat akan muncul otomatis.');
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
      const sample = notifications[0];
      const title = sample ? getNotifTitle(sample) : 'Pengingat Presentasi Besok';
      const body = sample
        ? getNotifBody(sample)
        : 'Kelompok 2 - Kapita Selekta Manajemen Pendidikan Islam, Senin 13:00-15:30, Ruang G 104, Anggota: Acep Hilman, Fitra Nurida';
      new Notification(title, { body });
      setFeedback('Notifikasi browser uji coba berhasil dikirim ke perangkat Anda.');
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
      label: opt.id === 'h1' ? 'H-1 Presentasi' : opt.id === 'hari-h' ? 'Hari H (Dimulai)' : opt.label,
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
      setError('Gagal memperbarui status notifikasi.');
    }
  }

  async function handleMarkAllRead() {
    setError('');
    setFeedback('');
    setMarkingAll(true);
    try {
      await api.markAllNotificationsRead();
      await onRefresh();
      setFeedback('Semua notifikasi telah ditandai Sudah Dibaca ✨');
    } catch {
      setError('Gagal menandai semua notifikasi sebagai dibaca.');
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-amber-50 via-pink-50 to-sky-50 border-2 border-amber-200 rounded-3xl p-5 sm:p-6 pastel-card flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 uppercase tracking-wider mb-1">
            <span>🔔</span>
            <span>Pengingat Presentasi · Kelas MPI 3A</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Daftar Notifikasi Presentasi ⭐
          </h1>
          <p className="text-sm text-slate-700 mt-1">
            {isAdmin
              ? 'Menampilkan seluruh pengingat otomatis jadwal presentasi kelas MPI 3A (H-1 & Hari H dimulai).'
              : 'Menampilkan pengingat otomatis khusus untuk jadwal presentasi kelompok Anda (H-1 & Hari H dimulai).'}
          </p>
        </div>

        <button
          type="button"
          disabled={unreadCount === 0 || markingAll}
          onClick={handleMarkAllRead}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-violet-500 to-pink-500 text-white text-xs font-bold hover:from-violet-600 hover:to-pink-600 disabled:opacity-45 shadow-sm transition-all whitespace-nowrap shrink-0"
        >
          <CheckCheck className="w-4 h-4" />
          <span>{markingAll ? 'Memproses...' : 'Tandai Semua Sudah Dibaca'}</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-900 text-sm font-medium animate-pop-in">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-2xl border-2 border-rose-200 bg-rose-50 text-rose-800 text-sm font-medium animate-pop-in">
          {error}
        </div>
      )}

      {/* Main Notification List (newest first) */}
      <section className="bg-white/95 border-2 border-amber-200 rounded-3xl overflow-hidden pastel-card">
        <div className="px-5 py-4 border-b border-amber-200 bg-gradient-to-r from-amber-50/90 via-pink-50/60 to-sky-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BellRing className={`w-4 h-4 text-amber-700 ${unreadCount > 0 ? 'animate-bell-ring' : ''}`} />
            <h2 className="font-display text-base font-extrabold text-amber-950">
              Semua Notifikasi ({notifications.length})
            </h2>
            {unreadCount > 0 && (
              <span className="text-[11px] font-bold text-rose-800 bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-full">
                {unreadCount} Belum Dibaca
              </span>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white/90 p-1 rounded-2xl border border-amber-200">
            {(
              [
                { id: 'all', label: `Semua (${notifications.length})` },
                { id: 'unread', label: `Belum Dibaca (${unreadCount})` },
                { id: 'read', label: `Sudah Dibaca (${readCount})` },
                { id: 'scheduled', label: `Terjadwal (${scheduledCount})` },
              ] as Array<{ id: FilterTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  filterTab === tab.id
                    ? tab.id === 'unread'
                      ? 'bg-rose-500 text-white shadow-xs'
                      : tab.id === 'read'
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : tab.id === 'scheduled'
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'bg-violet-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-amber-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredNotifications.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada notifikasi pada kategori ini.
          </div>
        ) : (
          <div className="divide-y divide-amber-100">
            {filteredNotifications.map((n, idx) => {
              const unread = isNotifUnread(n);
              const statusInfo = getNotifStatusLabel(n);
              return (
                <article
                  key={n.notifikasi_id}
                  style={{ animationDelay: `${Math.min(idx * 30, 360)}ms` }}
                  className={`p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors duration-200 animate-row-fade ${
                    unread
                      ? 'bg-pink-50/45 hover:bg-pink-50/80'
                      : 'bg-white hover:bg-amber-50/40'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 text-lg ${
                        unread
                          ? 'bg-gradient-to-br from-amber-100 to-pink-100 border-amber-300'
                          : n.status_kirim === 'Dibaca'
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-sky-50 border-sky-200'
                      }`}
                      aria-hidden="true"
                    >
                      {getNotifKindEmoji(n)}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {unread && (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                          {getNotifTitle(n)}
                        </h3>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-xl border ${statusInfo.badgeClass}`}
                        >
                          {statusInfo.label}
                        </span>
                        {n.is_demo === 1 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg border border-violet-200 bg-violet-100 text-violet-800">
                            Contoh Uji
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-slate-800 leading-relaxed">{getNotifBody(n)}</p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-mono-tabular font-medium">
                          <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                          {formatDateTimeIso(n.waktu_kirim)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Jadwal: <strong className="text-slate-800">{formatTanggalSingkat(n.tanggal)}</strong> ({n.waktu_mulai}–{n.waktu_selesai})
                        </span>
                        {isAdmin && n.jumlah_penerima ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-sky-800 font-semibold">
                              <Users className="w-3.5 h-3.5" />
                              {n.jumlah_penerima} anggota kelompok
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {unread && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.notifikasi_id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border-2 border-emerald-200 bg-white text-xs font-bold text-emerald-800 hover:bg-emerald-50 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Tandai Dibaca</span>
                      </button>
                    )}
                    {onViewSchedule && (
                      <button
                        type="button"
                        onClick={() => onViewSchedule(n.jadwal_id, n)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-violet-500 to-pink-500 text-white text-xs font-bold hover:from-violet-600 hover:to-pink-600 shadow-xs transition-all"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat Jadwal</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Device Permission Panel */}
        <section className="lg:col-span-6 bg-gradient-to-br from-sky-50/90 via-white to-emerald-50/70 border-2 border-sky-200 rounded-3xl p-6 flex flex-col justify-between pastel-card">
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="font-display text-base font-extrabold text-sky-950 flex items-center gap-2">
                <span>📱</span>
                <span>Notifikasi Browser / Perangkat</span>
              </h2>
              {permission === 'granted' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Aktif</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-xl">
                  <BellOff className="w-4 h-4 text-slate-500" />
                  <span>{permission === 'denied' ? 'Ditolak' : 'Belum Diaktifkan'}</span>
                </span>
              )}
            </div>
            <p className="text-sm text-slate-700 leading-relaxed mb-5">
              {supported
                ? 'Saat aplikasi dibuka, browser dapat menampilkan notifikasi pengingat dengan teks lengkap yang sama jika izin sudah aktif.'
                : 'Browser ini tidak mendukung notifikasi web, tetapi semua notifikasi tetap tampil lengkap di dalam aplikasi.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {permission !== 'granted' && supported && (
              <button
                type="button"
                onClick={requestDevicePermission}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white text-xs font-bold hover:from-sky-600 hover:to-indigo-600 transition-colors shadow-sm"
              >
                <Bell className="w-4 h-4" />
                <span>Izinkan Notifikasi Browser</span>
              </button>
            )}
            <button
              type="button"
              onClick={sendTestDeviceNotification}
              disabled={!supported || permission !== 'granted'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-sky-200 bg-white text-sky-900 text-xs font-bold hover:bg-sky-50 disabled:opacity-40 transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-sky-600" />
              <span>Uji Notifikasi Browser</span>
            </button>
          </div>
        </section>

        {/* Reminder Time Preferences */}
        <section className="lg:col-span-6 bg-gradient-to-br from-violet-50/90 via-white to-amber-50/70 border-2 border-violet-200 rounded-3xl p-6 pastel-card">
          <h2 className="font-display text-base font-extrabold text-violet-950 mb-1 flex items-center gap-2">
            <span>⏰</span>
            <span>Pengingat Otomatis</span>
          </h2>
          <p className="text-xs text-slate-700 mb-4 leading-relaxed">
            {isAdmin
              ? 'Setiap jadwal baru dari form Tambah Jadwal otomatis membuat 2 pengingat: H-1 Presentasi ("Besok ada presentasi") dan Hari H saat dimulai ("Presentasi dimulai sekarang").'
              : 'Secara default aktif 2 pengingat otomatis (H-1 & Hari H saat dimulai). Anda juga dapat menyesuaikannya di bawah ini.'}
          </p>

          {!isAdmin && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
                {REMINDER_OPTIONS.map((opt) => {
                  const checked = selectedIds.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center gap-3 p-3 rounded-2xl border-2 text-xs sm:text-sm cursor-pointer transition-colors ${
                        checked
                          ? 'border-violet-400 bg-violet-100/80 text-violet-950 font-bold'
                          : 'border-violet-100 bg-white hover:bg-violet-50/70 text-slate-700 font-medium'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                          checked ? 'bg-violet-600 border-violet-600 text-white' : 'border-violet-300 bg-white'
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
                className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-violet-500 to-purple-500 text-white text-xs font-bold hover:from-violet-600 hover:to-purple-600 disabled:opacity-50 transition-colors shadow-sm"
              >
                {saving ? 'Menyimpan...' : 'Simpan Pengaturan Pengingat'}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
