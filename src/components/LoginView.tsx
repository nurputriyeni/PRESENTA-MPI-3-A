import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { api, setAuthToken } from '../api';
import { SEED_MAHASISWA } from '../data/mpi3aSeed';
import type { AuthUser, BootstrapStatus, Mahasiswa } from '../types';
import { CuteLoader } from './CuteLoader';

interface LoginViewProps {
  onLoginSuccess: (user: AuthUser, mahasiswa: Mahasiswa | null) => void;
  justLoggedOutFrom?: 'admin' | 'mahasiswa' | null;
  onDismissLogoutNotice?: () => void;
}

export function LoginView({
  onLoginSuccess,
  justLoggedOutFrom = null,
  onDismissLogoutNotice,
}: LoginViewProps) {
  const [roleTab, setRoleTab] = useState<'mahasiswa' | 'admin'>(
    justLoggedOutFrom === 'admin' ? 'mahasiswa' : 'mahasiswa'
  );
  const [studentMode, setStudentMode] = useState<'login' | 'register'>('login');
  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [showMhsPassword, setShowMhsPassword] = useState(false);

  // Admin state
  const [adminUsername, setAdminUsername] = useState('sekretaris');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminSetupPassword, setAdminSetupPassword] = useState('');
  const [adminSetupConfirm, setAdminSetupConfirm] = useState('');

  // Mahasiswa state
  const [mhsUsername, setMhsUsername] = useState('');
  const [mhsPassword, setMhsPassword] = useState('');
  const [claimNim, setClaimNim] = useState('');
  const [claimNama, setClaimNama] = useState('');
  const [claimKelas, setClaimKelas] = useState('MPI 3A');
  const [claimPassword, setClaimPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getBootstrapStatus()
      .then((res) => {
        if (!active) return;
        setBootstrap(res);
        // If there are unclaimed students, pre-select first unclaimed NIM for smooth onboarding
        const firstUnclaimed = res.studentsPreview.find((s) => s.has_password === 0);
        if (firstUnclaimed) {
          setClaimNim(firstUnclaimed.nim);
          setClaimNama(firstUnclaimed.nama);
          setClaimKelas(firstUnclaimed.kelas);
        }
      })
      .catch((err) => {
        if (!active) return;
        setBootstrap({
          adminConfigured: true,
          adminEnvOverride: false,
          studentsPreview: SEED_MAHASISWA.map((s) => ({
            mahasiswa_id: s.mahasiswa_id,
            nim: s.nim,
            nama: s.nama,
            kelas: s.kelas,
            has_password: 0,
          })),
        });
        setClaimNim(SEED_MAHASISWA[0].nim);
        setClaimNama(SEED_MAHASISWA[0].nama);
        setClaimKelas(SEED_MAHASISWA[0].kelas);
        setError(err instanceof Error ? err.message : 'Gagal memuat status sistem.');
      })
      .finally(() => {
        if (active) setLoadingBootstrap(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedPreviewStudent = bootstrap?.studentsPreview.find((s) => s.nim === claimNim);

  async function handleAdminSetup(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (adminSetupPassword.length < 6) {
      setError('Kata sandi sekretaris minimal 6 karakter.');
      return;
    }
    if (adminSetupPassword !== adminSetupConfirm) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.setupAdmin(adminSetupPassword);
      setAuthToken(res.token);
      onLoginSuccess(res.user, res.mahasiswa);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan akun sekretaris.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.login(adminUsername, adminPassword, 'admin');
      setAuthToken(res.token);
      onLoginSuccess(res.user, res.mahasiswa);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login sekretaris gagal.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMahasiswaLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.login(mhsUsername, mhsPassword, 'mahasiswa');
      setAuthToken(res.token);
      onLoginSuccess(res.user, res.mahasiswa);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login mahasiswa gagal.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMahasiswaClaim(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (claimPassword.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.claimOrRegisterMahasiswa({
        nim: claimNim,
        nama: selectedPreviewStudent ? selectedPreviewStudent.nama : claimNama,
        kelas: selectedPreviewStudent ? selectedPreviewStudent.kelas : claimKelas,
        password: claimPassword,
      });
      setAuthToken(res.token);
      onLoginSuccess(res.user, res.mahasiswa);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aktivasi akun mahasiswa gagal.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSwitchAccount(targetRole?: 'admin' | 'mahasiswa') {
    const nextRole = targetRole ?? (roleTab === 'admin' ? 'mahasiswa' : 'admin');
    setRoleTab(nextRole);
    setStudentMode('login');
    setError('');
    setMhsUsername('');
    setMhsPassword('');
    setAdminPassword('');
    if (nextRole === 'admin') {
      setAdminUsername('sekretaris');
    }
    onDismissLogoutNotice?.();
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Decorative Floating Pastel Elements (never cover content) */}
      <div className="pointer-events-none select-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute top-20 left-4 sm:left-8 text-amber-300/75 animate-float-slow">
          <Star className="w-7 h-7 fill-amber-200/80" />
        </div>
        <div className="absolute top-28 right-5 sm:right-10 text-sky-300/80 animate-float-reverse">
          <Cloud className="w-10 h-10 fill-sky-100/90" />
        </div>
        <div className="hidden sm:block absolute bottom-14 left-8 text-pink-300/80 animate-float-reverse">
          <BookOpen className="w-8 h-8" />
        </div>
        <div className="hidden sm:block absolute bottom-20 right-10 text-violet-300/85 animate-float-slow">
          <Pencil className="w-7 h-7" />
        </div>
        <div className="hidden lg:block absolute top-1/2 left-4 text-emerald-300/75 animate-float-slow">
          <Star className="w-5 h-5 fill-emerald-100/80" />
        </div>
        <div className="hidden lg:block absolute top-1/3 right-6 text-pink-300/75 animate-float-reverse">
          <Cloud className="w-8 h-8 fill-pink-100/70" />
        </div>
      </div>

      {/* Top Bar */}
      <header className="relative z-10 bg-gradient-to-r from-pink-100/90 via-amber-50/85 to-sky-100/90 backdrop-blur border-b border-pink-200/80 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0 animate-presenta-bounce">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500 via-violet-500 to-sky-500 text-white flex items-center justify-center shadow-md shadow-pink-200">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <span className="font-display text-xl font-extrabold tracking-tight bg-gradient-to-r from-pink-600 via-violet-600 to-sky-600 bg-clip-text text-transparent">
                PRESENTA
              </span>
              <p className="text-xs font-semibold text-violet-700">Kelas MPI 3A ✨</p>
            </div>
          </div>
          <span className="text-xs sm:text-sm font-medium text-violet-900 truncate">
            🗓️ Pengelolaan dan Pengingat Jadwal Presentasi Kelas
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch animate-page-enter">
          {/* Left Column: Product Context & PRD Workflow */}
          <section className="lg:col-span-6 flex flex-col justify-between bg-white/95 border border-pink-200 rounded-3xl p-8 pastel-card">
            <div>
              <p className="text-xs font-bold text-pink-600 tracking-wide mb-2">
                ⭐ Sistem Jadwal Presentasi Terpusat · Kelas MPI 3A
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight mb-4">
                Pantau jadwal presentasi kelompok tanpa ada yang terlewat.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-7">
                PRESENTA menyatukan seluruh jadwal presentasi dari berbagai mata kuliah dalam satu tempat, lengkap dengan status pelaksanaan dan pengingat otomatis sebelum giliran presentasi tiba.
              </p>

              <div className="space-y-3.5 border-t border-pink-100 pt-6">
                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-pink-50/80 border border-pink-200/70">
                  <div className="w-9 h-9 rounded-xl bg-pink-200/80 text-pink-700 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-pink-950">1. Data dari PJ Mata Kuliah</h2>
                    <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                      PJ mata kuliah mengirimkan data kelompok, materi, tanggal, dan waktu kepada sekretaris kelas.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-violet-50/80 border border-violet-200/70">
                  <div className="w-9 h-9 rounded-xl bg-violet-200/80 text-violet-700 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-violet-950">2. Dikelola Sekretaris Kelas</h2>
                    <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                      Sekretaris mencatat, memperbarui jadwal, serta menandai status belum (merah) atau selesai (hijau).
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/70">
                  <div className="w-9 h-9 rounded-xl bg-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-emerald-950">3. Dipantau Mahasiswa</h2>
                    <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                      Mahasiswa masuk, mencari namanya, melihat jadwal pribadi lintas mata kuliah, dan mengaktifkan notifikasi.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-7 pt-4 border-t border-pink-100 flex items-center justify-between text-xs font-semibold text-violet-800">
              <span>📚 Aplikasi Komputer Manajemen</span>
              <span>🎓 Kelas MPI 3A · 2026</span>
            </div>
          </section>

          {/* Right Column: Login & Identity Card */}
          <section className="lg:col-span-6 bg-white/95 border border-sky-200 rounded-3xl p-8 flex flex-col justify-center pastel-card">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Masuk ke <span className="text-pink-600">PRESENTA</span> ✨
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Login khusus <strong>Mahasiswa</strong> dan <strong>Sekretaris (Admin)</strong>. Dosen tidak perlu login.
              </p>
            </div>

            {/* Role Selector Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-gradient-to-r from-sky-100/70 via-violet-100/60 to-pink-100/70 border border-violet-200/70 rounded-2xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setRoleTab('mahasiswa');
                  setError('');
                }}
                className={`py-2.5 px-3 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                  roleTab === 'mahasiswa'
                    ? 'bg-sky-600 text-white shadow-sm shadow-sky-200'
                    : 'text-slate-700 hover:bg-white/70'
                }`}
              >
                🎓 Mahasiswa (Peserta)
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab('admin');
                  setError('');
                }}
                className={`py-2.5 px-3 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                  roleTab === 'admin'
                    ? 'bg-pink-500 text-white shadow-sm shadow-pink-200'
                    : 'text-slate-700 hover:bg-white/70'
                }`}
              >
                🌸 Sekretaris Kelas (Admin)
              </button>
            </div>

            {justLoggedOutFrom && (
              <div className="mb-4 p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/90 text-emerald-900 text-xs sm:text-sm font-medium flex items-start gap-2.5 animate-pop-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Berhasil logout dari akun{' '}
                  <strong>{justLoggedOutFrom === 'admin' ? 'Sekretaris' : 'Mahasiswa'}</strong>. Data tetap aman — silakan masuk dengan akun lain!
                </span>
              </div>
            )}

            {error && (
              <div className="mb-5 p-3.5 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-medium">
                {error}
              </div>
            )}

            {loadingBootstrap ? (
              <CuteLoader
                compact
                message="Sebentar ya, lagi memuat..."
                subtitle="Menyiapkan data akun kelas MPI 3A"
              />
            ) : roleTab === 'admin' ? (
              bootstrap && !bootstrap.adminConfigured ? (
                <form onSubmit={handleAdminSetup} className="space-y-4">
                  <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/90 text-amber-950 text-xs leading-relaxed">
                    <strong>Pengaturan Awal Sekretaris:</strong> Akun admin{' '}
                    <span className="font-mono-tabular font-semibold">sekretaris</span> belum memiliki kata sandi. Buat kata sandi sekarang untuk mengaktifkan dashboard pengelolaan jadwal.
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">Username Admin</label>
                    <input
                      type="text"
                      value="sekretaris"
                      disabled
                      className="w-full px-4 py-2.5 rounded-2xl border border-pink-200 bg-pink-50/60 text-slate-700 text-sm font-mono-tabular"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">Buat Kata Sandi Baru</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={adminSetupPassword}
                      onChange={(e) => setAdminSetupPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full px-4 py-2.5 rounded-2xl border border-pink-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">Ulangi Kata Sandi</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={adminSetupConfirm}
                      onChange={(e) => setAdminSetupConfirm(e.target.value)}
                      placeholder="Masukkan kembali kata sandi"
                      className="w-full px-4 py-2.5 rounded-2xl border border-pink-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold hover:from-pink-600 hover:to-rose-600 shadow-sm shadow-pink-200 disabled:opacity-50 transition-all"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{submitting ? 'Mengaktifkan...' : 'Aktifkan & Masuk sebagai Sekretaris'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleAdminLogin} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">Username Sekretaris</label>
                    <input
                      type="text"
                      required
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      placeholder="sekretaris"
                      className="w-full px-4 py-2.5 rounded-2xl border border-pink-200 bg-pink-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">Password</label>
                    <div className="relative">
                      <input
                        type={showAdminPassword ? 'text' : 'password'}
                        required
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Masukkan password sekretaris"
                        className="w-full px-4 py-2.5 pr-11 rounded-2xl border border-pink-200 bg-pink-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPassword((v) => !v)}
                        aria-label={showAdminPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-pink-600 p-1"
                      >
                        {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold hover:from-pink-600 hover:to-rose-600 shadow-sm shadow-pink-200 disabled:opacity-50 transition-all"
                  >
                    <span>{submitting ? 'Memverifikasi...' : 'Masuk sebagai Sekretaris 🌸'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <div className="p-3.5 rounded-2xl border border-pink-200/80 bg-pink-50/70 text-xs text-pink-950 leading-relaxed">
                    🔐 Username sekretaris adalah <span className="font-mono-tabular font-bold">sekretaris</span>. Password dapat diganti kapan saja di menu <strong>Profil &amp; Pengaturan</strong>.
                  </div>
                </form>
              )
            ) : (
              <div>
                {studentMode === 'login' ? (
                  <form onSubmit={handleMahasiswaLogin} className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Username (Nama Lengkap)
                      </label>
                      <input
                        type="text"
                        required
                        list="mpi3a-student-names"
                        autoComplete="username"
                        value={mhsUsername}
                        onChange={(e) => setMhsUsername(e.target.value)}
                        placeholder="Contoh: Aulia Aqilatunnida"
                        className="w-full px-4 py-2.5 rounded-2xl border border-sky-200 bg-sky-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
                      />
                      <datalist id="mpi3a-student-names">
                        {(bootstrap?.studentsPreview || SEED_MAHASISWA).map((s) => (
                          <option key={s.mahasiswa_id} value={s.nama}>
                            {s.nim}
                          </option>
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">Password</label>
                      <div className="relative">
                        <input
                          type={showMhsPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={mhsPassword}
                          onChange={(e) => setMhsPassword(e.target.value)}
                          placeholder="Password awal = NIM (contoh: 2530109002)"
                          className="w-full px-4 py-2.5 pr-11 rounded-2xl border border-sky-200 bg-sky-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
                        />
                        <button
                          type="button"
                          onClick={() => setShowMhsPassword((v) => !v)}
                          aria-label={showMhsPassword ? 'Sembunyikan password' : 'Lihat password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-sky-600 p-1"
                        >
                          {showMhsPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl border border-sky-200/80 bg-sky-50/75 text-xs text-sky-950 leading-relaxed">
                      💡 <strong>Info Login Mahasiswa:</strong> Username = <strong>Nama Lengkap</strong>, Password awal = <strong>NIM</strong> (contoh: <span className="font-semibold">Aulia Aqilatunnida</span> / <span className="font-mono-tabular font-semibold">2530109002</span>). Setelah masuk, Anda bebas mengganti password di menu <strong>Profil &amp; Pengaturan</strong>.
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white text-sm font-bold hover:from-sky-600 hover:to-indigo-600 shadow-sm shadow-sky-200 disabled:opacity-50 transition-all"
                    >
                      <span>{submitting ? 'Memverifikasi...' : 'Masuk sebagai Mahasiswa 🎓'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <div className="flex items-center justify-between gap-2 pt-1 text-xs text-slate-600">
                      <span>Lupa password baru? Minta Sekretaris reset ke NIM.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setClaimNim('');
                          setClaimNama('');
                          setClaimKelas('MPI 3A');
                          setStudentMode('register');
                          setError('');
                        }}
                        className="text-violet-700 font-bold hover:underline shrink-0"
                      >
                        Daftar baru
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleMahasiswaClaim} className="space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-violet-100">
                      <span className="text-xs font-bold text-violet-800">Pendaftaran Mahasiswa Baru</span>
                      <button
                        type="button"
                        onClick={() => {
                          setStudentMode('login');
                          setError('');
                        }}
                        className="text-xs font-bold text-sky-700 hover:underline"
                      >
                        Kembali ke Login
                      </button>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">NIM</label>
                      <input
                        type="text"
                        required
                        value={claimNim}
                        onChange={(e) => setClaimNim(e.target.value)}
                        placeholder="Masukkan NIM"
                        className="w-full px-4 py-2.5 rounded-2xl border border-violet-200 bg-violet-50/30 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-violet-400"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-semibold text-slate-800 mb-1.5">Nama Lengkap</label>
                        <input
                          type="text"
                          required
                          value={claimNama}
                          onChange={(e) => setClaimNama(e.target.value)}
                          placeholder="Nama lengkap"
                          className="w-full px-4 py-2.5 rounded-2xl border border-violet-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-800 mb-1.5">Kelas</label>
                        <input
                          type="text"
                          required
                          value={claimKelas}
                          onChange={(e) => setClaimKelas(e.target.value)}
                          placeholder="MPI 3A"
                          className="w-full px-4 py-2.5 rounded-2xl border border-violet-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">Buat Password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={claimPassword}
                        onChange={(e) => setClaimPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full px-4 py-2.5 rounded-2xl border border-violet-200 bg-violet-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-violet-500 to-purple-500 text-white text-sm font-bold hover:from-violet-600 hover:to-purple-600 shadow-sm shadow-violet-200 disabled:opacity-50 transition-all"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>{submitting ? 'Memproses...' : 'Daftar & Masuk ✨'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Quick Ganti Akun Switch Button */}
            {!loadingBootstrap && (
              <div className="mt-5 pt-4 border-t border-pink-100 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => handleSwitchAccount()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl border border-pink-200 bg-pink-50/80 text-xs font-bold text-pink-800 hover:bg-pink-100 hover:border-pink-300 transition-all"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>
                    Ganti Akun:{' '}
                    {roleTab === 'admin'
                      ? 'Pindah ke Login Mahasiswa'
                      : 'Pindah ke Login Sekretaris'}
                  </span>
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
