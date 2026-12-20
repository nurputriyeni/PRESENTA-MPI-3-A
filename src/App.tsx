import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  X,
} from 'lucide-react';
import { api, setAuthToken } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { ClassTimetableView } from './components/ClassTimetableView';
import { CuteLoader } from './components/CuteLoader';
import { LoginView } from './components/LoginView';
import { LogoutConfirmModal } from './components/LogoutConfirmModal';
import { NotificationBellMenu } from './components/NotificationBellMenu';
import { NotificationsView } from './components/NotificationsView';
import { PastelConfettiBurst, ScheduleSuccessModal } from './components/PastelConfettiOverlay';
import { ScheduleDetailModal } from './components/ScheduleDetailModal';
import { ScheduleFormPage } from './components/ScheduleFormPage';
import { SettingsView } from './components/SettingsView';
import { StudentDashboard } from './components/StudentDashboard';
import { SEED_MAHASISWA, SEED_MATA_KULIAH } from './data/mpi3aSeed';
import { getNotifBody, getNotifTitle, isNotifUnread } from './utils/notificationFormat';
import type {
  AuthUser,
  JadwalPresentasi,
  Kelompok,
  Mahasiswa,
  MataKuliah,
  NotifikasiItem,
  PresentationStatus,
} from './types';

type ActivePage =
  | 'overview'
  | 'schedules'
  | 'form'
  | 'timetable'
  | 'master'
  | 'student-dashboard'
  | 'notifications'
  | 'settings';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mahasiswaProfile, setMahasiswaProfile] = useState<Mahasiswa | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [activePage, setActivePage] = useState<ActivePage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [schedules, setSchedules] = useState<JadwalPresentasi[]>([]);
  const [mataKuliahList, setMataKuliahList] = useState<MataKuliah[]>(SEED_MATA_KULIAH);
  const [kelompokList, setKelompokList] = useState<Kelompok[]>([]);
  const [mahasiswaList, setMahasiswaList] = useState<Mahasiswa[]>(SEED_MAHASISWA);
  const [notifications, setNotifications] = useState<NotifikasiItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [selectedJadwal, setSelectedJadwal] = useState<JadwalPresentasi | null>(null);
  const [editingJadwal, setEditingJadwal] = useState<JadwalPresentasi | null>(null);
  const [preselectedCourse, setPreselectedCourse] = useState<MataKuliah | null>(null);
  const [dueBanner, setDueBanner] = useState<{
    title: string;
    body: string;
    jadwalId?: number;
  } | null>(null);
  const [showWelcomeBurst, setShowWelcomeBurst] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [lastLoggedOutRole, setLastLoggedOutRole] = useState<'admin' | 'mahasiswa' | null>(null);
  const [scheduleSuccess, setScheduleSuccess] = useState<{ visible: boolean; isEdit: boolean }>({
    visible: false,
    isEdit: false,
  });

  const triggerWelcomeBurst = useCallback(() => {
    setShowWelcomeBurst(true);
  }, []);

  useEffect(() => {
    if (!showWelcomeBurst) return;
    const t = window.setTimeout(() => setShowWelcomeBurst(false), 2400);
    return () => window.clearTimeout(t);
  }, [showWelcomeBurst]);

  useEffect(() => {
    if (!scheduleSuccess.visible) return;
    const t = window.setTimeout(() => setScheduleSuccess((prev) => ({ ...prev, visible: false })), 2800);
    return () => window.clearTimeout(t);
  }, [scheduleSuccess.visible]);

  // Restore session from HttpOnly cookie across page reloads
  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setMahasiswaProfile(res.mahasiswa);
        setActivePage(res.user.role === 'admin' ? 'overview' : 'student-dashboard');
        triggerWelcomeBurst();
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setMahasiswaProfile(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [triggerWelcomeBurst]);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [jadwalsRes, mksRes, groupsRes, studentsRes, notifsRes] = await Promise.allSettled([
        api.getJadwal(),
        api.getMataKuliah(),
        api.getKelompok(),
        api.getMahasiswa(),
        api.getNotifikasi(),
      ]);
      if (jadwalsRes.status === 'fulfilled') setSchedules(jadwalsRes.value);
      if (mksRes.status === 'fulfilled' && mksRes.value.length > 0) setMataKuliahList(mksRes.value);
      if (groupsRes.status === 'fulfilled') setKelompokList(groupsRes.value);
      if (studentsRes.status === 'fulfilled' && studentsRes.value.length > 0) setMahasiswaList(studentsRes.value);
      if (notifsRes.status === 'fulfilled') setNotifications(notifsRes.value);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadAllData();
  }, [user, loadAllData]);

  // Poll due notifications for logged-in admin or mahasiswa, and trigger browser notification when allowed
  useEffect(() => {
    if (!user) return;

    const getSeenKey = () => `presenta_seen_notifs_${user.user_id}`;
    const readSeenIds = (): Set<number> => {
      try {
        const raw = window.sessionStorage.getItem(getSeenKey());
        const arr = raw ? (JSON.parse(raw) as number[]) : [];
        return new Set(Array.isArray(arr) ? arr : []);
      } catch {
        return new Set();
      }
    };
    const saveSeenIds = (set: Set<number>) => {
      try {
        window.sessionStorage.setItem(getSeenKey(), JSON.stringify(Array.from(set)));
      } catch {
        // ignore storage restrictions
      }
    };

    const runCheck = async () => {
      try {
        const res = await api.checkDueNotifications();
        if (res.due.length > 0) {
          const first = res.due[0];
          const title = first.judul || `Pengingat Presentasi (${first.jenis_pengingat})`;
          const body =
            first.pesan ||
            `${first.nama_kelompok} - ${first.nama_mata_kuliah}, ${first.tanggal} ${first.waktu_mulai}-${first.waktu_selesai}`;
          setDueBanner({ title, body, jadwalId: first.jadwal_id });

          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            const seen = readSeenIds();
            for (const d of res.due) {
              if (seen.has(d.notifikasi_id)) continue;
              seen.add(d.notifikasi_id);
              const nTitle = d.judul || `Pengingat Presentasi (${d.jenis_pengingat})`;
              const nBody =
                d.pesan ||
                `${d.nama_kelompok} - ${d.nama_mata_kuliah}, ${d.tanggal} ${d.waktu_mulai}-${d.waktu_selesai}`;
              new Notification(nTitle, { body: nBody });
            }
            saveSeenIds(seen);
          }

          const updatedNotifs = await api.getNotifikasi();
          setNotifications(updatedNotifs);
        }
      } catch {
        // ignore polling transient errors
      }
    };

    runCheck();
    const timer = window.setInterval(runCheck, 20000);
    return () => window.clearInterval(timer);
  }, [user]);

  // Trigger in-app banner + browser notification once on app open when unread notifications exist
  useEffect(() => {
    if (!user || notifications.length === 0) return;
    const unread = notifications.filter(isNotifUnread);
    if (unread.length === 0) return;

    const latest = unread[0];
    setDueBanner((prev) =>
      prev
        ? prev
        : {
            title: getNotifTitle(latest),
            body: getNotifBody(latest),
            jadwalId: latest.jadwal_id,
          }
    );

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      const seenKey = `presenta_browser_notifs_${user.user_id}`;
      let seen = new Set<number>();
      try {
        const raw = window.sessionStorage.getItem(seenKey);
        seen = new Set(raw ? (JSON.parse(raw) as number[]) : []);
      } catch {
        seen = new Set();
      }
      let changed = false;
      for (const item of unread.slice(0, 2)) {
        if (seen.has(item.notifikasi_id)) continue;
        seen.add(item.notifikasi_id);
        changed = true;
        try {
          new Notification(getNotifTitle(item), { body: getNotifBody(item) });
        } catch {
          // ignore if blocked by browser frame
        }
      }
      if (changed) {
        try {
          window.sessionStorage.setItem(seenKey, JSON.stringify(Array.from(seen)));
        } catch {
          // ignore
        }
      }
    }
  }, [user, notifications]);

  function handleLoginSuccess(loggedUser: AuthUser, mhs: Mahasiswa | null) {
    setLastLoggedOutRole(null);
    setUser(loggedUser);
    setMahasiswaProfile(mhs);
    setActivePage(loggedUser.role === 'admin' ? 'overview' : 'student-dashboard');
    triggerWelcomeBurst();
  }

  function handleRequestLogout() {
    setShowLogoutConfirm(true);
  }

  async function handleConfirmLogout() {
    const previousRole = user?.role ?? null;
    setLoggingOut(true);
    try {
      await api.logout().catch(() => {});
    } finally {
      setAuthToken('');
      setUser(null);
      setMahasiswaProfile(null);
      setSchedules([]);
      setKelompokList([]);
      setNotifications([]);
      setSelectedJadwal(null);
      setEditingJadwal(null);
      setPreselectedCourse(null);
      setDueBanner(null);
      setShowWelcomeBurst(false);
      setShowLogoutConfirm(false);
      setMobileMenuOpen(false);
      setLoggingOut(false);
      setLastLoggedOutRole(previousRole);
    }
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-white/95 border-2 border-pink-200 rounded-3xl px-8 py-4 pastel-card">
          <CuteLoader
            message="Sebentar ya, lagi memuat..."
            subtitle="Memulihkan sesi PRESENTA Kelas MPI 3A"
          />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onLoginSuccess={handleLoginSuccess}
        justLoggedOutFrom={lastLoggedOutRole}
        onDismissLogoutNotice={() => setLastLoggedOutRole(null)}
      />
    );
  }

  const isAdmin = user.role === 'admin';
  const unreadNotifCount = notifications.filter(isNotifUnread).length;

  const navItems: Array<{
    id: ActivePage;
    label: string;
    emoji: string;
    icon: typeof LayoutDashboard;
    activeClass: string;
    iconWrapClass: string;
  }> = isAdmin
    ? [
        {
          id: 'overview',
          label: 'Dashboard Sekretaris',
          emoji: '🌸',
          icon: LayoutDashboard,
          activeClass: 'bg-pink-100 text-pink-950 border-pink-300 shadow-xs',
          iconWrapClass: 'bg-pink-200/80 text-pink-700',
        },
        {
          id: 'schedules',
          label: 'Kelola Jadwal',
          emoji: '🗓️',
          icon: CalendarDays,
          activeClass: 'bg-sky-100 text-sky-950 border-sky-300 shadow-xs',
          iconWrapClass: 'bg-sky-200/80 text-sky-700',
        },
        {
          id: 'form',
          label: 'Tambah Jadwal',
          emoji: '✨',
          icon: PlusCircle,
          activeClass: 'bg-rose-100 text-rose-950 border-rose-300 shadow-xs',
          iconWrapClass: 'bg-rose-200/80 text-rose-700',
        },
        {
          id: 'timetable',
          label: 'Jadwal Kuliah & Absen',
          emoji: '📚',
          icon: GraduationCap,
          activeClass: 'bg-violet-100 text-violet-950 border-violet-300 shadow-xs',
          iconWrapClass: 'bg-violet-200/80 text-violet-700',
        },
        {
          id: 'master',
          label: 'MK & Kelompok',
          emoji: '🌿',
          icon: BookOpen,
          activeClass: 'bg-emerald-100 text-emerald-950 border-emerald-300 shadow-xs',
          iconWrapClass: 'bg-emerald-200/80 text-emerald-700',
        },
        {
          id: 'notifications',
          label: 'Notifikasi',
          emoji: '⭐',
          icon: Bell,
          activeClass: 'bg-amber-100 text-amber-950 border-amber-300 shadow-xs',
          iconWrapClass: 'bg-amber-200/80 text-amber-700',
        },
        {
          id: 'settings',
          label: 'Profil & Pengaturan',
          emoji: '🔐',
          icon: KeyRound,
          activeClass: 'bg-teal-100 text-teal-950 border-teal-300 shadow-xs',
          iconWrapClass: 'bg-teal-200/80 text-teal-700',
        },
      ]
    : [
        {
          id: 'student-dashboard',
          label: 'Jadwal Saya',
          emoji: '🗓️',
          icon: CalendarDays,
          activeClass: 'bg-sky-100 text-sky-950 border-sky-300 shadow-xs',
          iconWrapClass: 'bg-sky-200/80 text-sky-700',
        },
        {
          id: 'timetable',
          label: 'Jadwal Kuliah & Absen',
          emoji: '📚',
          icon: GraduationCap,
          activeClass: 'bg-violet-100 text-violet-950 border-violet-300 shadow-xs',
          iconWrapClass: 'bg-violet-200/80 text-violet-700',
        },
        {
          id: 'notifications',
          label: 'Notifikasi Pengingat',
          emoji: '⭐',
          icon: Bell,
          activeClass: 'bg-amber-100 text-amber-950 border-amber-300 shadow-xs',
          iconWrapClass: 'bg-amber-200/80 text-amber-700',
        },
        {
          id: 'settings',
          label: 'Profil & Pengaturan',
          emoji: '🔐',
          icon: KeyRound,
          activeClass: 'bg-teal-100 text-teal-950 border-teal-300 shadow-xs',
          iconWrapClass: 'bg-teal-200/80 text-teal-700',
        },
      ];

  async function handleModalToggleStatus(jadwal: JadwalPresentasi, nextStatus: PresentationStatus) {
    if (!isAdmin) return;
    await api.updateJadwalStatus(jadwal.jadwal_id, nextStatus);
    await loadAllData();
    setSelectedJadwal((prev) => (prev ? { ...prev, status: nextStatus } : null));
  }

  async function handleModalDelete(jadwal: JadwalPresentasi) {
    if (!isAdmin) return;
    await api.deleteJadwal(jadwal.jadwal_id);
    setSelectedJadwal(null);
    await loadAllData();
  }

  async function handleMarkNotifRead(notifId: number) {
    await api.updateNotifikasiStatus(notifId, 'Dibaca').catch(() => {});
    await loadAllData();
  }

  async function handleMarkAllNotifsRead() {
    await api.markAllNotificationsRead().catch(() => {});
    setDueBanner(null);
    await loadAllData();
  }

  async function handleViewScheduleFromNotif(jadwalId: number, notif?: NotifikasiItem) {
    if (notif && isNotifUnread(notif)) {
      api.updateNotifikasiStatus(notif.notifikasi_id, 'Dibaca').then(() => loadAllData()).catch(() => {});
    }
    const found = schedules.find((s) => s.jadwal_id === jadwalId);
    if (found) {
      setSelectedJadwal(found);
      return;
    }
    try {
      const fetched = await api.getJadwalDetail(jadwalId);
      setSelectedJadwal(fetched);
    } catch {
      setActivePage('timetable');
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {showWelcomeBurst && <PastelConfettiBurst />}

      {/* Mobile Top Header */}
      <header className="lg:hidden bg-gradient-to-r from-pink-100/95 via-violet-100/90 to-sky-100/95 backdrop-blur border-b border-pink-200 px-4 py-3 flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 whitespace-nowrap animate-presenta-bounce">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-500 via-violet-500 to-sky-500 text-white flex items-center justify-center shadow-sm">
            <CalendarCheck className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <span className="font-display text-base font-extrabold bg-gradient-to-r from-pink-600 via-violet-600 to-sky-600 bg-clip-text text-transparent">
              PRESENTA
            </span>
            <p className="text-[11px] font-semibold text-violet-700">Kelas MPI 3A</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <NotificationBellMenu
            notifications={notifications}
            onViewSchedule={handleViewScheduleFromNotif}
            onMarkRead={handleMarkNotifRead}
            onMarkAllRead={handleMarkAllNotifsRead}
            onOpenAllNotifications={() => {
              setActivePage('notifications');
              setMobileMenuOpen(false);
            }}
          />
          <button
            type="button"
            onClick={handleRequestLogout}
            aria-label="Logout / Keluar"
            title="Logout / Keluar"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-pink-300 bg-pink-100 text-pink-800 hover:bg-pink-200 shadow-xs text-xs font-bold transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Buka menu navigasi"
            className="p-2 rounded-xl border border-pink-200 bg-white/90 text-violet-800 shadow-xs"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-40 flex' : 'hidden'
        } lg:static lg:flex lg:w-68 lg:shrink-0 flex-col bg-gradient-to-b from-pink-50/95 via-violet-50/90 to-sky-50/95 border-r border-pink-200/80`}
      >
        <div className="p-5 border-b border-pink-200/70 flex items-center justify-between">
          <div className="flex items-center gap-3 whitespace-nowrap animate-presenta-bounce">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500 via-violet-500 to-sky-500 text-white flex items-center justify-center shadow-md shadow-pink-200/70">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <span className="font-display text-xl font-extrabold tracking-tight bg-gradient-to-r from-pink-600 via-violet-600 to-sky-600 bg-clip-text text-transparent">
                PRESENTA
              </span>
              <p className="text-xs font-semibold text-violet-700 mt-0.5">Kelas MPI 3A ✨</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-xl bg-white/80 text-violet-700 border border-pink-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'form') {
                    setEditingJadwal(null);
                    setPreselectedCourse(null);
                  }
                  setActivePage(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`group w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-sm font-medium border transition-all duration-200 whitespace-nowrap ${
                  active
                    ? `${item.activeClass} font-semibold scale-[1.01]`
                    : 'border-transparent text-slate-700 hover:bg-white/80 hover:border-pink-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 ${
                      item.iconWrapClass
                    } ${active ? 'scale-110 -rotate-3 animate-icon-pop' : 'group-hover:scale-105'}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {item.id === 'notifications' && unreadNotifCount > 0 && (
                    <span className="text-[11px] font-mono-tabular font-bold text-white bg-rose-500 px-1.5 py-0.5 rounded-full shadow-xs">
                      {unreadNotifCount}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className={`text-xs transition-transform duration-200 ${active ? 'scale-125' : ''}`}
                  >
                    {item.emoji}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* User Profile & Logout */}
        <div className="p-4 border-t border-pink-200/70 bg-white/60 space-y-2.5">
          <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-sky-50 border border-emerald-200/70 space-y-2">
            <div>
              <p className="text-xs font-bold text-slate-900 truncate">
                {isAdmin ? '👩‍💼 Sekretaris Kelas' : `🎓 ${mahasiswaProfile?.nama || user.username}`}
              </p>
              <p className="text-xs text-slate-600 truncate mt-0.5">
                {isAdmin
                  ? `Admin · ${user.username}`
                  : `${mahasiswaProfile?.nim || user.username} · ${mahasiswaProfile?.kelas || 'MPI 3A'}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActivePage('settings');
                setMobileMenuOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50/90 text-[11px] font-bold text-teal-900 hover:bg-teal-100 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Ganti Password</span>
            </button>
          </div>
          <button
            type="button"
            onClick={handleRequestLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl border-2 border-pink-300 bg-gradient-to-r from-pink-100 to-rose-100 text-xs font-bold text-rose-800 hover:from-pink-200 hover:to-rose-200 shadow-xs transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout / Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Bar */}
        <header className="hidden lg:flex items-center justify-between gap-8 bg-gradient-to-r from-white/95 via-pink-50/70 to-sky-50/80 backdrop-blur border-b border-pink-200/70 px-8 py-4">
          <div className="text-sm text-slate-600 whitespace-nowrap flex items-center gap-2">
            <span className="font-display font-bold bg-gradient-to-r from-pink-600 via-violet-600 to-sky-600 bg-clip-text text-transparent">
              PRESENTA
            </span>
            <span className="text-xs font-medium text-violet-700">Kelas MPI 3A</span>
            <span className="text-pink-300">/</span>
            <span className="font-semibold text-slate-900">
              {navItems.find((n) => n.id === activePage)?.label || 'Beranda'}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <NotificationBellMenu
              notifications={notifications}
              onViewSchedule={handleViewScheduleFromNotif}
              onMarkRead={handleMarkNotifRead}
              onMarkAllRead={handleMarkAllNotifsRead}
              onOpenAllNotifications={() => setActivePage('notifications')}
            />
            {isAdmin && activePage !== 'form' && (
              <button
                type="button"
                onClick={() => {
                  setEditingJadwal(null);
                  setPreselectedCourse(null);
                  setActivePage('form');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white text-xs font-bold hover:from-pink-600 hover:to-rose-600 shadow-sm shadow-pink-200 btn-pulse-pastel transition-all whitespace-nowrap"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Tambah Jadwal ✨</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRequestLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border-2 border-pink-300 bg-gradient-to-r from-pink-100 to-rose-100 text-rose-800 text-xs font-bold hover:from-pink-200 hover:to-rose-200 shadow-xs transition-all whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {showWelcomeBurst && (
            <div className="mb-5 px-4 py-3 rounded-2xl border border-pink-200 bg-gradient-to-r from-pink-50 via-violet-50 to-sky-50 flex items-center justify-between gap-3 pastel-card animate-presenta-bounce">
              <p className="text-xs sm:text-sm font-bold text-violet-950">
                🎉 Selamat datang di <span className="text-pink-600">PRESENTA</span> Kelas MPI 3A! Semangat presentasinya hari ini ✨
              </p>
              <button
                type="button"
                onClick={() => setShowWelcomeBurst(false)}
                className="text-xs font-bold text-violet-700 hover:text-violet-950 px-2 py-1 rounded-xl"
              >
                Tutup
              </button>
            </div>
          )}

          {dueBanner && (
            <div className="mb-6 p-4 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-yellow-50 to-pink-50 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pastel-card animate-pop-in">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-200/90 text-amber-800 flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5 animate-bell-ring" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold tracking-wide text-amber-900">
                    🔔 {dueBanner.title}
                  </p>
                  <p className="text-xs sm:text-sm font-medium mt-0.5 text-slate-900 leading-relaxed">
                    {dueBanner.body}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                {dueBanner.jadwalId && (
                  <button
                    type="button"
                    onClick={() => {
                      handleViewScheduleFromNotif(dueBanner.jadwalId!);
                      setDueBanner(null);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-500 to-pink-500 text-white text-xs font-bold hover:from-violet-600 hover:to-pink-600 shadow-xs whitespace-nowrap"
                  >
                    Lihat Jadwal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDueBanner(null)}
                  aria-label="Tutup pengingat"
                  className="p-1.5 text-amber-800 hover:bg-amber-200/60 rounded-xl"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {loadingData &&
          schedules.length === 0 &&
          activePage !== 'timetable' &&
          activePage !== 'form' &&
          activePage !== 'settings' ? (
            <div className="bg-white/90 border border-violet-200 rounded-3xl pastel-card">
              <CuteLoader
                message="Sebentar ya, lagi memuat..."
                subtitle="Mengambil jadwal presentasi kelas MPI 3A"
              />
            </div>
          ) : (
            <div key={activePage} className="animate-page-enter">
              {activePage === 'settings' ? (
                <SettingsView
                  user={user}
                  mahasiswaProfile={mahasiswaProfile}
                  mahasiswaList={mahasiswaList}
                  onUserUpdated={(updatedUser) => setUser(updatedUser)}
                  onRefreshAll={loadAllData}
                  onRequestLogout={handleRequestLogout}
                />
              ) : activePage === 'timetable' ? (
                <ClassTimetableView
                  isAdmin={isAdmin}
                  mataKuliahList={mataKuliahList}
                  mahasiswaList={mahasiswaList}
                  onScheduleForCourse={
                    isAdmin
                      ? (mk) => {
                          setEditingJadwal(null);
                          setPreselectedCourse(mk);
                          setActivePage('form');
                        }
                      : undefined
                  }
                />
              ) : isAdmin ? (
                activePage === 'form' ? (
                  <ScheduleFormPage
                    key={`${editingJadwal?.jadwal_id || 'new'}-${preselectedCourse?.mata_kuliah_id || 0}`}
                    editingJadwal={editingJadwal}
                    preselectedCourse={preselectedCourse}
                    mataKuliahList={mataKuliahList}
                    kelompokList={kelompokList}
                    mahasiswaList={mahasiswaList}
                    onCancel={() => {
                      setEditingJadwal(null);
                      setPreselectedCourse(null);
                      setActivePage('schedules');
                    }}
                    onSaved={async () => {
                      const wasEdit = Boolean(editingJadwal);
                      await loadAllData();
                      setEditingJadwal(null);
                      setPreselectedCourse(null);
                      setActivePage('schedules');
                      setScheduleSuccess({ visible: true, isEdit: wasEdit });
                    }}
                  />
                ) : activePage === 'notifications' ? (
              <NotificationsView
                isAdmin
                notifications={notifications}
                onRefresh={loadAllData}
                onViewSchedule={handleViewScheduleFromNotif}
              />
            ) : (
              <AdminDashboard
                activeSection={
                  activePage === 'master'
                    ? 'master'
                    : activePage === 'schedules'
                    ? 'schedules'
                    : 'overview'
                }
                schedules={schedules}
                mataKuliahList={mataKuliahList}
                kelompokList={kelompokList}
                mahasiswaList={mahasiswaList}
                onOpenAddJadwal={() => {
                  setEditingJadwal(null);
                  setPreselectedCourse(null);
                  setActivePage('form');
                }}
                onOpenEditJadwal={(j) => {
                  setEditingJadwal(j);
                  setPreselectedCourse(null);
                  setActivePage('form');
                }}
                onSelectJadwal={setSelectedJadwal}
                onRefreshAll={loadAllData}
              />
            )
          ) : activePage === 'notifications' ? (
            <NotificationsView
              isAdmin={false}
              notifications={notifications}
              onRefresh={loadAllData}
              onViewSchedule={handleViewScheduleFromNotif}
            />
          ) : (
              <StudentDashboard
                currentMahasiswa={mahasiswaProfile}
                allMahasiswa={mahasiswaList}
                allSchedules={schedules}
                onSelectJadwal={setSelectedJadwal}
              />
            )}
            </div>
          )}
        </main>
      </div>

      {/* Schedule Detail Modal */}
      <ScheduleDetailModal
        jadwal={selectedJadwal}
        isAdmin={isAdmin}
        onClose={() => setSelectedJadwal(null)}
        onEdit={(j) => {
          setSelectedJadwal(null);
          setPreselectedCourse(null);
          setEditingJadwal(j);
          setActivePage('form');
        }}
        onDelete={handleModalDelete}
        onToggleStatus={handleModalToggleStatus}
      />

      {/* Schedule Created / Updated Celebration Modal */}
      <ScheduleSuccessModal
        visible={scheduleSuccess.visible}
        isEdit={scheduleSuccess.isEdit}
        onClose={() => setScheduleSuccess((prev) => ({ ...prev, visible: false }))}
      />

      {/* Cute Logout Confirmation Modal */}
      <LogoutConfirmModal
        visible={showLogoutConfirm}
        isAdmin={isAdmin}
        userLabel={mahasiswaProfile?.nama || user.username}
        loading={loggingOut}
        onCancel={() => {
          if (!loggingOut) setShowLogoutConfirm(false);
        }}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}
