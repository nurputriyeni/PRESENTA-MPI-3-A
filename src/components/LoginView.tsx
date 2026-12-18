import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, CalendarCheck, KeyRound, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { api, setAuthToken } from '../api';
import type { AuthUser, BootstrapStatus, Mahasiswa } from '../types';

interface LoginViewProps {
  onLoginSuccess: (user: AuthUser, mahasiswa: Mahasiswa | null) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [roleTab, setRoleTab] = useState<'mahasiswa' | 'admin'>('mahasiswa');
  const [studentMode, setStudentMode] = useState<'login' | 'claim'>('login');
  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);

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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">PRESENTA</span>
          </div>
          <span className="text-xs sm:text-sm text-slate-500 truncate">
            Pengelolaan dan Pengingat Jadwal Presentasi Kelas
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left Column: Product Context & PRD Workflow */}
          <section className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8">
            <div>
              <p className="text-xs font-semibold text-blue-700 tracking-wide mb-3">
                Sistem Jadwal Presentasi Terpusat
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight mb-4">
                Pantau jadwal presentasi kelompok tanpa ada yang terlewat.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-8">
                PRESENTA menyatukan seluruh jadwal presentasi dari berbagai mata kuliah dalam satu tempat, lengkap dengan status pelaksanaan dan pengingat otomatis sebelum giliran presentasi tiba.
              </p>

              <div className="space-y-5 border-t border-slate-100 pt-6">
                <div className="flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">1. Data dari PJ Mata Kuliah</h2>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      PJ mata kuliah mengirimkan data kelompok, materi, tanggal, dan waktu kepada sekretaris kelas.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">2. Dikelola Sekretaris Kelas</h2>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Sekretaris mencatat, memperbarui jadwal, serta menandai status belum (merah) atau selesai (hijau).
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">3. Dipantau Mahasiswa</h2>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Mahasiswa masuk, mencari namanya, melihat jadwal pribadi lintas mata kuliah, dan mengaktifkan notifikasi.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Aplikasi Komputer Manajemen</span>
              <span>Kelas MPI 3A</span>
            </div>
          </section>

          {/* Right Column: Login & Identity Card */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-center">
            <div className="mb-6">
              <h2 className="font-display text-xl font-bold text-slate-900">Masuk ke PRESENTA</h2>
              <p className="text-sm text-slate-500 mt-1">Pilih peran Anda untuk mengakses jadwal presentasi.</p>
            </div>

            {/* Role Selector Tabs */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setRoleTab('mahasiswa');
                  setError('');
                }}
                className={`py-2 px-3 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  roleTab === 'mahasiswa'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Mahasiswa (Peserta)
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab('admin');
                  setError('');
                }}
                className={`py-2 px-3 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  roleTab === 'admin'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sekretaris Kelas (Admin)
              </button>
            </div>

            {error && (
              <div className="mb-5 p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">
                {error}
              </div>
            )}

            {loadingBootstrap ? (
              <div className="py-10 text-center text-sm text-slate-500">Memuat informasi akun...</div>
            ) : roleTab === 'admin' ? (
              bootstrap && !bootstrap.adminConfigured ? (
                <form onSubmit={handleAdminSetup} className="space-y-4">
                  <div className="p-3.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-900 text-xs leading-relaxed">
                    <strong>Pengaturan Awal Sekretaris:</strong> Akun admin <span className="font-mono-tabular font-semibold">sekretaris</span> belum memiliki kata sandi. Buat kata sandi sekarang untuk mengaktifkan dashboard pengelolaan jadwal.
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Username Admin</label>
                    <input
                      type="text"
                      value="sekretaris"
                      disabled
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 text-sm font-mono-tabular"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Buat Kata Sandi Baru</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={adminSetupPassword}
                      onChange={(e) => setAdminSetupPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Ulangi Kata Sandi</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={adminSetupConfirm}
                      onChange={(e) => setAdminSetupConfirm(e.target.value)}
                      placeholder="Masukkan kembali kata sandi"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{submitting ? 'Mengaktifkan...' : 'Aktifkan & Masuk sebagai Sekretaris'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleAdminLogin} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Username Sekretaris</label>
                    <input
                      type="text"
                      required
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      placeholder="sekretaris"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Kata Sandi</label>
                    <input
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Masukkan kata sandi sekretaris"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors"
                  >
                    <span>{submitting ? 'Memverifikasi...' : 'Masuk sebagai Sekretaris'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )
            ) : (
              <div>
                <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setStudentMode('login');
                      setError('');
                    }}
                    className={`text-xs font-semibold pb-1 border-b-2 transition-colors ${
                      studentMode === 'login'
                        ? 'border-blue-700 text-blue-700'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Sudah Punya Kata Sandi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStudentMode('claim');
                      setError('');
                    }}
                    className={`text-xs font-semibold pb-1 border-b-2 transition-colors ${
                      studentMode === 'claim'
                        ? 'border-blue-700 text-blue-700'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Aktivasi / Daftar Mahasiswa Baru
                  </button>
                </div>

                {studentMode === 'login' ? (
                  <form onSubmit={handleMahasiswaLogin} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">NIM / Username</label>
                      <input
                        type="text"
                        required
                        value={mhsUsername}
                        onChange={(e) => setMhsUsername(e.target.value)}
                        placeholder="Contoh: 2530109012"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Kata Sandi</label>
                      <input
                        type="password"
                        required
                        value={mhsPassword}
                        onChange={(e) => setMhsPassword(e.target.value)}
                        placeholder="Masukkan kata sandi Anda"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors"
                    >
                      <span>{submitting ? 'Memverifikasi...' : 'Masuk sebagai Mahasiswa'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {bootstrap && bootstrap.studentsPreview.some((s) => s.has_password === 0) && (
                      <p className="text-xs text-slate-500 pt-1">
                        Baru pertama kali masuk?{' '}
                        <button
                          type="button"
                          onClick={() => setStudentMode('claim')}
                          className="text-blue-700 font-medium hover:underline"
                        >
                          Aktifkan akun mahasiswa dengan NIM Anda
                        </button>
                        .
                      </p>
                    )}
                  </form>
                ) : (
                  <form onSubmit={handleMahasiswaClaim} className="space-y-4">
                    {bootstrap && bootstrap.studentsPreview.some((s) => s.has_password === 0) && (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">
                          Pilih Nama Terdaftar di Kelas (Opsional)
                        </label>
                        <select
                          value={selectedPreviewStudent ? selectedPreviewStudent.nim : ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setClaimNim(val);
                            const found = bootstrap.studentsPreview.find((s) => s.nim === val);
                            if (found) {
                              setClaimNama(found.nama);
                              setClaimKelas(found.kelas);
                            } else {
                              setClaimNama('');
                              setClaimKelas('MPI 3A');
                            }
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                        >
                          <option value="">-- Daftar Mahasiswa Baru --</option>
                          {bootstrap.studentsPreview
                            .filter((s) => s.has_password === 0)
                            .map((s) => (
                              <option key={s.mahasiswa_id} value={s.nim}>
                                {s.nama} ({s.nim} · {s.kelas})
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">NIM</label>
                      <input
                        type="text"
                        required
                        value={claimNim}
                        onChange={(e) => setClaimNim(e.target.value)}
                        placeholder="Masukkan NIM"
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    {!selectedPreviewStudent && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1.5">Nama Lengkap</label>
                          <input
                            type="text"
                            required
                            value={claimNama}
                            onChange={(e) => setClaimNama(e.target.value)}
                            placeholder="Nama lengkap"
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1.5">Kelas</label>
                          <input
                            type="text"
                            required
                            value={claimKelas}
                            onChange={(e) => setClaimKelas(e.target.value)}
                            placeholder="MPI 3A"
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Buat Kata Sandi</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={claimPassword}
                        onChange={(e) => setClaimPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>{submitting ? 'Memproses...' : 'Aktifkan & Masuk'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
