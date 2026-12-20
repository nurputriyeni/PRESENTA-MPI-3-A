import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { api } from '../api';
import type { AuthUser, Mahasiswa } from '../types';

interface SettingsViewProps {
  user: AuthUser;
  mahasiswaProfile: Mahasiswa | null;
  mahasiswaList: Mahasiswa[];
  onUserUpdated: (updatedUser: AuthUser) => void;
  onRefreshAll: () => Promise<void>;
  onRequestLogout?: () => void;
}

export function SettingsView({
  user,
  mahasiswaProfile,
  mahasiswaList,
  onUserUpdated,
  onRefreshAll,
  onRequestLogout,
}: SettingsViewProps) {
  const isAdmin = user.role === 'admin';

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Admin reset student password state
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmResetId, setConfirmResetId] = useState<number | null>(null);
  const [resettingId, setResettingId] = useState<number | null>(null);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mahasiswaList;
    return mahasiswaList.filter(
      (m) => m.nama.toLowerCase().includes(q) || m.nim.toLowerCase().includes(q)
    );
  }, [mahasiswaList, searchQuery]);

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordSuccess('');
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Password saat ini wajib diisi.');
      return;
    }
    if (!newPassword.trim()) {
      setPasswordError('Password baru tidak boleh kosong.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      onUserUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password berhasil diperbarui! Gunakan password baru saat login berikutnya.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Gagal mengganti password.');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleResetStudentPassword(m: Mahasiswa) {
    setResetMessage('');
    setResetError('');
    setResettingId(m.mahasiswa_id);
    try {
      const res = await api.resetMahasiswaPassword(m.mahasiswa_id);
      setConfirmResetId(null);
      setResetMessage(`Password ${res.nama} berhasil direset kembali ke NIM (${res.nim}).`);
      await onRefreshAll();
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Gagal mereset password mahasiswa.');
    } finally {
      setResettingId(null);
    }
  }

  const isUsingDefaultPassword = !isAdmin && user.password_is_default === 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="bg-gradient-to-r from-pink-100/90 via-violet-100/85 to-sky-100/90 border border-violet-200/80 rounded-3xl p-6 pastel-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 text-white flex items-center justify-center shadow-md shadow-violet-200 shrink-0">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                Profil &amp; Pengaturan Akun 🔐
              </h1>
              <p className="text-xs sm:text-sm text-slate-700 mt-0.5">
                {isAdmin
                  ? 'Kelola password akun sekretaris dan reset password mahasiswa yang lupa.'
                  : 'Lihat info akun Anda dan ganti password awal (NIM) kapan saja.'}
              </p>
            </div>
          </div>
          <span
            className={`self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
              isAdmin
                ? 'bg-pink-100 text-pink-900 border-pink-300'
                : 'bg-sky-100 text-sky-900 border-sky-300'
            }`}
          >
            {isAdmin ? <ShieldCheck className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
            <span>{isAdmin ? 'Sekretaris (Admin)' : 'Mahasiswa MPI 3A'}</span>
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profile Summary Card */}
        <section className="lg:col-span-5 bg-white/95 border border-sky-200 rounded-3xl p-6 pastel-card space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <UserCog className="w-4 h-4" />
            </div>
            <h2 className="font-display text-base font-extrabold text-slate-900">Informasi Profil</h2>
          </div>

          <div className="space-y-3 pt-1">
            <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-100">
              <p className="text-[11px] font-bold uppercase tracking-wide text-sky-700">
                {isAdmin ? 'Peran Akun' : 'Nama Lengkap (Username Login)'}
              </p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {isAdmin ? 'Sekretaris Kelas (Admin)' : mahasiswaProfile?.nama || user.username}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-violet-50/70 border border-violet-100">
              <p className="text-[11px] font-bold uppercase tracking-wide text-violet-700">
                {isAdmin ? 'Username Login' : 'NIM (Password Awal)'}
              </p>
              <p className="text-sm font-mono-tabular font-bold text-slate-900 mt-0.5">
                {isAdmin ? user.username : mahasiswaProfile?.nim || user.username}
              </p>
            </div>

            {!isAdmin && (
              <div className="p-3.5 rounded-2xl bg-pink-50/70 border border-pink-100">
                <p className="text-[11px] font-bold uppercase tracking-wide text-pink-700">Kelas</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {mahasiswaProfile?.kelas || 'MPI 3A'}
                </p>
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Status Password</p>
                <p className="text-xs font-medium text-slate-700 mt-0.5">
                  {isUsingDefaultPassword
                    ? 'Masih memakai password awal (NIM).'
                    : 'Sudah menggunakan password pilihan sendiri.'}
                </p>
              </div>
              <span
                className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
                  isUsingDefaultPassword
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                }`}
              >
                {isUsingDefaultPassword ? 'Password Awal' : 'Password Kustom'}
              </span>
            </div>
          </div>

          {!isAdmin && (
            <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 leading-relaxed">
              💡 Jika suatu saat lupa password baru Anda, silakan hubungi <strong>Sekretaris Kelas</strong> untuk mereset password kembali ke NIM Anda.
            </div>
          )}

          {onRequestLogout && (
            <button
              type="button"
              onClick={onRequestLogout}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-pink-300 bg-gradient-to-r from-pink-100 to-rose-100 text-sm font-bold text-rose-800 hover:from-pink-200 hover:to-rose-200 shadow-xs transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout / Ganti Akun</span>
            </button>
          )}
        </section>

        {/* Change Password Form */}
        <section className="lg:col-span-7 bg-white/95 border border-pink-200 rounded-3xl p-6 pastel-card">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">Ganti Password</h2>
              <p className="text-xs text-slate-600">
                {isAdmin
                  ? 'Perbarui password sekretaris kapan saja.'
                  : 'Password baru bebas sesuai keinginan Anda.'}
              </p>
            </div>
          </div>

          {passwordSuccess && (
            <div className="mb-4 p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-sm font-medium flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          {passwordError && (
            <div className="mb-4 p-3.5 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-medium">
              {passwordError}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Password Saat Ini</label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={
                    isAdmin
                      ? 'Masukkan password sekretaris saat ini'
                      : 'Jika belum pernah diganti, masukkan NIM Anda'
                  }
                  className="w-full px-4 py-2.5 pr-11 rounded-2xl border border-pink-200 bg-pink-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Sembunyikan password saat ini' : 'Lihat password saat ini'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-pink-600 p-1"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Password Baru</label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Masukkan password baru pilihan Anda"
                  className="w-full px-4 py-2.5 pr-11 rounded-2xl border border-violet-200 bg-violet-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Sembunyikan password baru' : 'Lihat password baru'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-violet-600 p-1"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  className="w-full px-4 py-2.5 pr-11 rounded-2xl border border-sky-200 bg-sky-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={
                    showConfirm ? 'Sembunyikan konfirmasi password' : 'Lihat konfirmasi password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-sky-600 p-1"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-white text-sm font-bold shadow-sm disabled:opacity-50 transition-all ${
                isAdmin
                  ? 'bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 shadow-pink-200'
                  : 'bg-gradient-to-r from-sky-500 to-violet-500 hover:from-sky-600 hover:to-violet-600 shadow-sky-200'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>{savingPassword ? 'Menyimpan...' : 'Ganti Password'}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Admin-only Reset Student Password Section */}
      {isAdmin && (
        <section className="bg-white/95 border border-violet-200 rounded-3xl overflow-hidden pastel-card">
          <div className="px-6 py-4 bg-gradient-to-r from-violet-100/90 via-pink-50 to-sky-50 border-b border-violet-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-violet-950 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-violet-700" />
                <span>Reset Password Mahasiswa ke NIM</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Jika ada mahasiswa yang lupa password barunya, klik <strong>Reset ke NIM</strong> agar bisa login lagi memakai NIM.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-violet-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau NIM..."
                className="w-full pl-9 pr-3.5 py-2 rounded-2xl border border-violet-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>
          </div>

          {resetMessage && (
            <div className="mx-6 mt-4 p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-sm font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{resetMessage}</span>
            </div>
          )}

          {resetError && (
            <div className="mx-6 mt-4 p-3.5 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-medium">
              {resetError}
            </div>
          )}

          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-violet-200 bg-violet-50/70 text-xs font-bold text-violet-950">
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4">NIM</th>
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">Status Password</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-100 text-sm">
                {filteredStudents.map((m, idx) => {
                  const isDefault = m.password_is_default !== 0;
                  const isConfirming = confirmResetId === m.mahasiswa_id;
                  const isBusy = resettingId === m.mahasiswa_id;

                  return (
                    <tr
                      key={m.mahasiswa_id}
                      className={`transition-colors ${
                        idx % 2 === 0
                          ? 'bg-white hover:bg-violet-50/60'
                          : 'bg-pink-50/25 hover:bg-sky-50/70'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-violet-700">
                        {idx + 1}.
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-sky-900">
                        {m.nim}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{m.nama}</td>
                      <td className="py-3 px-4">
                        {isDefault ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-100/80 text-amber-900 border border-amber-200">
                            Password Awal (NIM)
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-bold bg-violet-100/85 text-violet-900 border border-violet-200">
                            Password Kustom
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResetStudentPassword(m)}
                              className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 disabled:opacity-50"
                            >
                              {isBusy ? 'Mereset...' : 'Ya, Reset'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmResetId(null)}
                              className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setResetMessage('');
                              setResetError('');
                              setConfirmResetId(m.mahasiswa_id);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-violet-300 bg-violet-100/80 text-violet-900 text-xs font-bold hover:bg-violet-200 whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset ke NIM</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                      Tidak ada mahasiswa yang cocok dengan pencarian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
