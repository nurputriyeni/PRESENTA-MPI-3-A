import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarClock, CheckCheck, Eye } from 'lucide-react';
import type { NotifikasiItem } from '../types';
import { formatDateTimeIso } from '../utils/format';
import {
  getNotifBody,
  getNotifKindEmoji,
  getNotifStatusLabel,
  getNotifTitle,
  isNotifUnread,
} from '../utils/notificationFormat';

interface NotificationBellMenuProps {
  notifications: NotifikasiItem[];
  onViewSchedule: (jadwalId: number, notif: NotifikasiItem) => void;
  onMarkRead: (notifId: number) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onOpenAllNotifications: () => void;
}

export function NotificationBellMenu({
  notifications,
  onViewSchedule,
  onMarkRead,
  onMarkAllRead,
  onOpenAllNotifications,
}: NotificationBellMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter(isNotifUnread).length;
  const previewList = notifications.slice(0, 5);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
        aria-expanded={open}
        className={`relative w-10 h-10 rounded-2xl border-2 flex items-center justify-center transition-all shadow-xs ${
          unreadCount > 0
            ? 'bg-gradient-to-br from-amber-100 via-yellow-50 to-pink-100 border-amber-300 text-amber-900 hover:from-amber-200 hover:to-pink-200'
            : 'bg-white/90 border-violet-200 text-violet-700 hover:bg-violet-50'
        }`}
      >
        <Bell className={`w-5 h-5 ${unreadCount > 0 ? 'animate-bell-ring' : ''}`} />
        {unreadCount > 0 && (
          <>
            <span
              className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[11px] font-bold font-mono-tabular flex items-center justify-center border-2 border-white shadow-sm"
              aria-hidden="true"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          </>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Panel Notifikasi Terbaru"
          className="absolute right-0 mt-2.5 w-[min(92vw,390px)] bg-white border-2 border-amber-200 rounded-3xl shadow-xl shadow-violet-200/50 overflow-hidden z-50 animate-pop-in"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-amber-100/90 via-pink-50 to-sky-50 border-b border-amber-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span aria-hidden="true">🔔</span>
              <h3 className="font-display text-sm font-extrabold text-amber-950 truncate">
                Notifikasi Presentasi
              </h3>
              {unreadCount > 0 && (
                <span className="text-[11px] font-bold text-rose-800 bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-full shrink-0">
                  {unreadCount} baru
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await onMarkAllRead();
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-800 hover:text-violet-950 bg-white/80 hover:bg-white border border-violet-200 px-2 py-1 rounded-xl shrink-0"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Baca semua</span>
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-amber-100">
            {previewList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Belum ada notifikasi pengingat presentasi saat ini.
              </div>
            ) : (
              previewList.map((n) => {
                const unread = isNotifUnread(n);
                const statusInfo = getNotifStatusLabel(n);
                return (
                  <div
                    key={n.notifikasi_id}
                    className={`p-3.5 transition-colors ${
                      unread ? 'bg-pink-50/55 hover:bg-pink-50' : 'bg-white hover:bg-sky-50/40'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-sm border ${
                          unread
                            ? 'bg-amber-100 border-amber-300'
                            : n.status_kirim === 'Dibaca'
                            ? 'bg-emerald-50 border-emerald-200'
                            : 'bg-sky-50 border-sky-200'
                        }`}
                        aria-hidden="true"
                      >
                        {getNotifKindEmoji(n)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-extrabold text-slate-900 leading-snug flex items-center gap-1.5">
                            {unread && (
                              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
                            )}
                            <span>{getNotifTitle(n)}</span>
                          </p>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-lg border shrink-0 ${statusInfo.badgeClass}`}
                          >
                            {statusInfo.label}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-700 leading-relaxed mt-1">
                          {getNotifBody(n)}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono-tabular text-slate-500">
                            <CalendarClock className="w-3 h-3" />
                            {formatDateTimeIso(n.waktu_kirim)}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {unread && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onMarkRead(n.notifikasi_id);
                                }}
                                className="text-[11px] font-bold text-slate-700 hover:text-slate-950 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
                              >
                                Dibaca
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setOpen(false);
                                onViewSchedule(n.jadwal_id, n);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-gradient-to-r from-violet-500 to-pink-500 hover:from-violet-600 hover:to-pink-600 px-2.5 py-1 rounded-lg shadow-xs"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Lihat Jadwal</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 bg-gradient-to-r from-violet-50 via-pink-50 to-amber-50 border-t border-amber-200 flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-600">
              Menampilkan {previewList.length} dari {notifications.length} notifikasi
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenAllNotifications();
              }}
              className="text-xs font-extrabold text-violet-800 hover:text-violet-950 hover:underline"
            >
              Daftar Notifikasi →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
