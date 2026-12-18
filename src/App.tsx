import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  X,
} from 'lucide-react';
import { api, setAuthToken } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { ClassTimetableView } from './components/ClassTimetableView';
import { LoginView } from './components/LoginView';
import { NotificationsView } from './components/NotificationsView';
import { ScheduleDetailModal } from './components/ScheduleDetailModal';
import { ScheduleFormPage } from './components/ScheduleFormPage';
import { StudentDashboard } from './components/StudentDashboard';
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
  | 'notifications';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mahasiswaProfile, setMahasiswaProfile] = useState<Mahasiswa | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [activePage, setActivePage] = useState<ActivePage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [schedules, setSchedules] = useState<JadwalPresentasi[]>([]);
  const [mataKuliahList, setMataKuliahList] = useState<MataKuliah[]>([]);
  const [kelompokList, setKelompokList] = useState<Kelompok[]>([]);
  const [mahasiswaList, setMahasiswaList] = useState<Mahasiswa[]>([]);
  const [notifications, setNotifications] = useState<NotifikasiItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [selectedJadwal, setSelectedJadwal] = useState<JadwalPresentasi | null>(null);
  const [editingJadwal, setEditingJadwal] = useState<JadwalPresentasi | null>(null);
  const [preselectedCourse, setPreselectedCourse] = useState<MataKuliah | null>(null);
  const [dueBanner, setDueBanner] = useState<string | null>(null);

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
  }, []);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [jadwals, mks, groups, students, notifs] = await Promise.all([
        api.getJadwal(),
        api.getMataKuliah(),
        api.getKelompok(),
        api.getMahasiswa(),
        api.getNotifikasi(),
      ]);
      setSchedules(jadwals);
      setMataKuliahList(mks);
      setKelompokList(groups);
      setMahasiswaList(students);
      setNotifications(notifs);
    } catch {
      // handled gracefully by views
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadAllData();
  }, [user, loadAllData]);

  // Poll due notifications for logged-in mahasiswa
  useEffect(() => {
    if (!user || user.role !== 'mahasiswa') return;

    const runCheck = async () => {
      try {
        const res = await api.checkDueNotifications();
        if (res.due.length > 0) {
          const first = res.due[0];
          const msg = `${first.jenis_pengingat}: ${first.nama_mata_kuliah} (${first.nama_kelompok}) — ${first.materi} pada ${first.tanggal} pukul ${first.waktu_mulai}`;
          setDueBanner(msg);
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            for (const d of res.due) {
              new Notification(`Pengingat Presentasi (${d.jenis_pengingat})`, {
                body: `${d.nama_mata_kuliah} · ${d.nama_kelompok}: ${d.materi} (${d.tanggal} ${d.waktu_mulai})`,
              });
            }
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

  function handleLoginSuccess(loggedUser: AuthUser, mhs: Mahasiswa | null) {
    setUser(loggedUser);
    setMahasiswaProfile(mhs);
    setActivePage(loggedUser.role === 'admin' ? 'overview' : 'student-dashboard');
  }

  async function handleLogout() {
    await api.logout().catch(() => {});
    setAuthToken('');
    setUser(null);
    setMahasiswaProfile(null);
    setSelectedJadwal(null);
    setEditingJadwal(null);
    setPreselectedCourse(null);
    setDueBanner(null);
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">Memulihkan sesi PRESENTA...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  const isAdmin = user.role === 'admin';
  const unreadNotifCount = notifications.filter((n) => n.status_kirim === 'Terkirim').length;

  const navItems: Array<{ id: ActivePage; label: string; icon: typeof LayoutDashboard }> = isAdmin
    ? [
        { id: 'overview', label: 'Dashboard Sekretaris', icon: LayoutDashboard },
        { id: 'schedules', label: 'Kelola Jadwal', icon: CalendarDays },
        { id: 'form', label: 'Tambah Jadwal', icon: PlusCircle },
        { id: 'timetable', label: 'Jadwal Kuliah & Absen', icon: GraduationCap },
        { id: 'master', label: 'MK & Kelompok', icon: BookOpen },
        { id: 'notifications', label: 'Notifikasi', icon: Bell },
      ]
    : [
        { id: 'student-dashboard', label: 'Jadwal Saya', icon: CalendarDays },
        { id: 'timetable', label: 'Jadwal Kuliah & Absen', icon: GraduationCap },
        { id: 'notifications', label: 'Notifikasi Pengingat', icon: Bell },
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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Mobile Top Header */}
      <header className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 whitespace-nowrap">
          <div className="w-7 h-7 rounded-lg bg-blue-700 text-white flex items-center justify-center">
            <CalendarCheck className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-bold text-slate-900">PRESENTA</span>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Buka menu navigasi"
          className="p-2 rounded-lg border border-slate-200 text-slate-700"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-40 flex' : 'hidden'
        } lg:static lg:flex lg:w-64 lg:shrink-0 flex-col bg-white border-r border-slate-200`}
      >
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">PRESENTA</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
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
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadNotifCount > 0 && (
                  <span className="text-xs font-mono-tabular font-semibold text-blue-700">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Profile & Logout */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div>
            <p className="text-xs font-semibold text-slate-900 truncate">
              {isAdmin ? 'Sekretaris Kelas' : mahasiswaProfile?.nama || user.username}
            </p>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {isAdmin
                ? `Admin · ${user.username}`
                : `${mahasiswaProfile?.nim || user.username} · ${mahasiswaProfile?.kelas || ''}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Bar */}
        <header className="hidden lg:flex items-center justify-between gap-8 bg-white border-b border-slate-200 px-8 py-4">
          <div className="text-sm text-slate-600 whitespace-nowrap">
            <span className="text-slate-400">PRESENTA</span>
            <span className="mx-2 text-slate-300">/</span>
            <span className="font-medium text-slate-900">
              {navItems.find((n) => n.id === activePage)?.label || 'Beranda'}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {isAdmin && activePage !== 'form' && (
              <button
                type="button"
                onClick={() => {
                  setEditingJadwal(null);
                  setPreselectedCourse(null);
                  setActivePage('form');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Tambah Jadwal</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {dueBanner && (
            <div className="mb-6 p-4 rounded-xl border border-blue-200 bg-blue-50 text-blue-900 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Bell className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
                    Pengingat Jadwal Presentasi
                  </p>
                  <p className="text-sm font-medium mt-0.5">{dueBanner}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDueBanner(null)}
                className="p-1 text-blue-700 hover:bg-blue-100 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loadingData && schedules.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">Memuat data jadwal presentasi...</div>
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
                  await loadAllData();
                  setEditingJadwal(null);
                  setPreselectedCourse(null);
                  setActivePage('schedules');
                }}
              />
            ) : activePage === 'notifications' ? (
              <NotificationsView
                isAdmin
                notifications={notifications}
                onRefresh={loadAllData}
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
            />
          ) : (
            <StudentDashboard
              currentMahasiswa={mahasiswaProfile}
              allMahasiswa={mahasiswaList}
              allSchedules={schedules}
              onSelectJadwal={setSelectedJadwal}
            />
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
    </div>
  );
}
