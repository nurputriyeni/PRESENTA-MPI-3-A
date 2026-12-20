import { useMemo, useState, type FormEvent } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Edit3,
  LayoutList,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../api';
import type { JadwalPresentasi, Kelompok, Mahasiswa, MataKuliah, PresentationStatus } from '../types';
import { formatTanggalIndonesia, formatTanggalSingkat } from '../utils/format';
import { CalendarView } from './CalendarView';
import { StatusMarker } from './StatusMarker';

interface AdminDashboardProps {
  activeSection: 'overview' | 'schedules' | 'master';
  schedules: JadwalPresentasi[];
  mataKuliahList: MataKuliah[];
  kelompokList: Kelompok[];
  mahasiswaList: Mahasiswa[];
  onOpenAddJadwal: () => void;
  onOpenEditJadwal: (jadwal: JadwalPresentasi) => void;
  onSelectJadwal: (jadwal: JadwalPresentasi) => void;
  onRefreshAll: () => Promise<void>;
}

export function AdminDashboard({
  activeSection,
  schedules,
  mataKuliahList,
  kelompokList,
  mahasiswaList,
  onOpenAddJadwal,
  onOpenEditJadwal,
  onSelectJadwal,
  onRefreshAll,
}: AdminDashboardProps) {
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCourse, setFilterCourse] = useState<number>(0);
  const [filterStatus, setFilterStatus] = useState<'ALL' | PresentationStatus>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');

  // Master data forms
  const [mkNama, setMkNama] = useState('');
  const [mkKode, setMkKode] = useState('');
  const [mhsNim, setMhsNim] = useState('');
  const [mhsNama, setMhsNama] = useState('');
  const [mhsKelas, setMhsKelas] = useState('MPI 3A');
  const [grpMkId, setGrpMkId] = useState<number>(mataKuliahList[0]?.mata_kuliah_id || 0);
  const [grpNama, setGrpNama] = useState('');
  const [grpMembers, setGrpMembers] = useState<number[]>([]);
  const [masterFeedback, setMasterFeedback] = useState('');

  const totalCount = schedules.length;
  const belumCount = schedules.filter((s) => s.status === 'Belum').length;
  const selesaiCount = schedules.filter((s) => s.status === 'Selesai').length;

  const filteredSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (filterCourse && s.mata_kuliah_id !== filterCourse) return false;
      if (filterStatus !== 'ALL' && s.status !== filterStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchText =
          s.materi.toLowerCase().includes(q) ||
          s.nama_mata_kuliah.toLowerCase().includes(q) ||
          s.kode_mata_kuliah.toLowerCase().includes(q) ||
          s.nama_kelompok.toLowerCase().includes(q) ||
          s.anggota.some((a) => a.nama.toLowerCase().includes(q) || a.nim.toLowerCase().includes(q));
        if (!matchText) return false;
      }
      return true;
    });
  }, [schedules, filterCourse, filterStatus, searchQuery]);

  async function handleToggleStatus(jadwal: JadwalPresentasi) {
    setActionError('');
    const next: PresentationStatus = jadwal.status === 'Belum' ? 'Selesai' : 'Belum';
    try {
      await api.updateJadwalStatus(jadwal.jadwal_id, next);
      await onRefreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    }
  }

  async function handleDeleteSchedule(jadwalId: number) {
    setActionError('');
    try {
      await api.deleteJadwal(jadwalId);
      setConfirmDeleteId(null);
      await onRefreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghapus jadwal.');
    }
  }

  async function handleAddMataKuliah(e: FormEvent) {
    e.preventDefault();
    setActionError('');
    setMasterFeedback('');
    try {
      await api.createMataKuliah({ nama_mata_kuliah: mkNama.trim(), kode_mata_kuliah: mkKode.trim().toUpperCase() });
      setMkNama('');
      setMkKode('');
      setMasterFeedback('Mata kuliah berhasil ditambahkan.');
      await onRefreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menambahkan mata kuliah.');
    }
  }

  async function handleDeleteMataKuliah(id: number) {
    setActionError('');
    try {
      await api.deleteMataKuliah(id);
      await onRefreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghapus mata kuliah.');
    }
  }

  async function handleAddMahasiswa(e: FormEvent) {
    e.preventDefault();
    setActionError('');
    setMasterFeedback('');
    try {
      await api.createMahasiswa({ nim: mhsNim.trim(), nama: mhsNama.trim(), kelas: mhsKelas.trim() });
      setMhsNim('');
      setMhsNama('');
      setMasterFeedback('Data mahasiswa berhasil ditambahkan ke daftar kelas.');
      await onRefreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menambahkan mahasiswa.');
    }
  }

  async function handleDeleteMahasiswa(id: number) {
    setActionError('');
    try {
      await api.deleteMahasiswa(id);
      await onRefreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghapus mahasiswa.');
    }
  }

  async function handleAddKelompok(e: FormEvent) {
    e.preventDefault();
    setActionError('');
    setMasterFeedback('');
    const targetMk = grpMkId || mataKuliahList[0]?.mata_kuliah_id;
    if (!targetMk || !grpNama.trim() || grpMembers.length === 0) {
      setActionError('Pilih mata kuliah, isi nama kelompok, dan pilih minimal satu anggota.');
      return;
    }
    try {
      await api.createKelompok({
        mata_kuliah_id: targetMk,
        nama_kelompok: grpNama.trim(),
        anggota_ids: grpMembers,
      });
      setGrpNama('');
      setGrpMembers([]);
      setMasterFeedback('Kelompok presentasi berhasil disimpan.');
      await onRefreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menyimpan kelompok.');
    }
  }

  async function handleDeleteKelompok(id: number) {
    setActionError('');
    try {
      await api.deleteKelompok(id);
      await onRefreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghapus kelompok.');
    }
  }

  if (activeSection === 'overview') {
    const upcoming = schedules.filter((s) => s.status === 'Belum').slice(0, 5);
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-pink-50 via-amber-50/70 to-violet-50 border border-pink-200 rounded-3xl p-5 sm:p-6 pastel-card flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              🌸 Dashboard Sekretaris Kelas
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Kelola data presentasi dari PJ Mata Kuliah dan perbarui status pelaksanaan kelas MPI 3A.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddJadwal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold hover:from-pink-600 hover:to-rose-600 shadow-sm shadow-pink-200 btn-pulse-pastel transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jadwal ✨</span>
          </button>
        </div>

        {actionError && (
          <div className="p-3.5 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-medium">
            {actionError}
          </div>
        )}

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-sky-50 to-blue-50 border border-sky-200 rounded-3xl p-5 pastel-card">
            <p className="text-xs font-bold text-sky-800">🗓️ Total Jadwal</p>
            <p className="font-display text-3xl font-extrabold text-sky-950 mt-1.5 tabular-nums">{totalCount}</p>
          </div>
          <div className="bg-gradient-to-br from-rose-50 to-pink-50 border border-rose-200 rounded-3xl p-5 pastel-card">
            <p className="text-xs font-bold text-rose-800">⏰ Belum Dipresentasikan</p>
            <p className="font-display text-3xl font-extrabold text-rose-700 mt-1.5 tabular-nums">{belumCount}</p>
          </div>
          <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 rounded-3xl p-5 pastel-card">
            <p className="text-xs font-bold text-emerald-800">✅ Sudah Selesai</p>
            <p className="font-display text-3xl font-extrabold text-emerald-700 mt-1.5 tabular-nums">{selesaiCount}</p>
          </div>
          <div className="bg-gradient-to-br from-violet-50 to-purple-50 border border-violet-200 rounded-3xl p-5 pastel-card">
            <p className="text-xs font-bold text-violet-800">📚 Mata Kuliah · Kelompok</p>
            <p className="font-display text-3xl font-extrabold text-violet-950 mt-1.5 tabular-nums">
              {mataKuliahList.length} · {kelompokList.length}
            </p>
          </div>
        </div>

        {/* Upcoming Queue */}
        <section className="bg-white/95 border border-pink-200 rounded-3xl overflow-hidden pastel-card">
          <div className="px-6 py-4 bg-gradient-to-r from-rose-50/90 via-pink-50/80 to-amber-50/70 border-b border-pink-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                ⏰ Jadwal Belum Dipresentasikan ({belumCount})
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Tandai selesai setelah kelompok melaksanakan presentasi di kelas.
              </p>
            </div>
          </div>

          {upcoming.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              🌟 Seluruh jadwal presentasi saat ini sudah selesai.
            </div>
          ) : (
            <div className="divide-y divide-pink-100">
              {upcoming.map((item) => (
                <div
                  key={item.jadwal_id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-pink-50/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectJadwal(item)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mb-1">
                      <span className="font-mono-tabular font-bold text-violet-700">{item.kode_mata_kuliah}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium">{item.nama_mata_kuliah}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-pink-700">{item.nama_kelompok}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 truncate">{item.materi}</p>
                    <p className="text-xs text-slate-600 mt-1">
                      🗓️ {formatTanggalIndonesia(item.tanggal)} · ⏰ {item.waktu_mulai}–{item.waktu_selesai} WIB ·{' '}
                      {item.anggota.map((a) => a.nama).join(', ')}
                    </p>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <StatusMarker status={item.status} />
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Tandai Selesai</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (activeSection === 'master') {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-emerald-50 via-sky-50 to-violet-50 border border-emerald-200 rounded-3xl p-5 sm:p-6 pastel-card">
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            🌿 Mata Kuliah, Kelompok & Mahasiswa
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola data induk mata kuliah, kelompok presentasi, dan daftar mahasiswa kelas MPI 3A.
          </p>
        </div>

        {actionError && (
          <div className="p-3.5 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-medium">
            {actionError}
          </div>
        )}
        {masterFeedback && (
          <div className="p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-sm font-medium">
            {masterFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Mata Kuliah */}
          <section className="bg-white/95 border border-violet-200 rounded-3xl p-6 space-y-4 pastel-card">
            <h2 className="font-display text-base font-extrabold text-violet-950">
              📚 Daftar Mata Kuliah ({mataKuliahList.length})
            </h2>
            <form onSubmit={handleAddMataKuliah} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={mkKode}
                onChange={(e) => setMkKode(e.target.value)}
                placeholder="Kode (AKM301)"
                className="px-3.5 py-2 rounded-2xl border border-violet-200 bg-violet-50/25 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
              <input
                type="text"
                required
                value={mkNama}
                onChange={(e) => setMkNama(e.target.value)}
                placeholder="Nama Mata Kuliah"
                className="sm:col-span-2 px-3.5 py-2 rounded-2xl border border-violet-200 bg-violet-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
              <button
                type="submit"
                className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Mata Kuliah</span>
              </button>
            </form>

            <div className="border border-violet-200 rounded-2xl divide-y divide-violet-100 max-h-96 overflow-y-auto bg-white">
              {mataKuliahList.map((mk) => (
                <div
                  key={mk.mata_kuliah_id}
                  className="flex items-start justify-between gap-3 px-4 py-3 text-sm hover:bg-violet-50/40"
                >
                  <div className="min-w-0">
                    <div>
                      <span className="font-mono-tabular text-xs font-bold text-violet-700 mr-2">
                        {mk.kode_mata_kuliah}
                      </span>
                      <span className="font-bold text-slate-900">{mk.nama_mata_kuliah}</span>
                    </div>
                    {(mk.hari || mk.ruang || mk.dosen_pengampu) && (
                      <p className="text-xs text-slate-600 mt-0.5">
                        {[
                          mk.hari && mk.waktu_mulai_kuliah
                            ? `${mk.hari} ${mk.waktu_mulai_kuliah}–${mk.waktu_selesai_kuliah}`
                            : mk.hari,
                          mk.ruang ? `Ruang ${mk.ruang}` : '',
                          mk.dosen_pengampu,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {mk.pj_mata_kuliah && (
                      <p className="text-xs text-slate-600 mt-0.5">⭐ PJ MK: {mk.pj_mata_kuliah}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMataKuliah(mk.mata_kuliah_id)}
                    aria-label={`Hapus ${mk.nama_mata_kuliah}`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 shrink-0 rounded-xl hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Mahasiswa */}
          <section className="bg-white/95 border border-sky-200 rounded-3xl p-6 space-y-4 pastel-card">
            <h2 className="font-display text-base font-extrabold text-sky-950">
              🎓 Daftar Mahasiswa ({mahasiswaList.length})
            </h2>
            <form onSubmit={handleAddMahasiswa} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={mhsNim}
                onChange={(e) => setMhsNim(e.target.value)}
                placeholder="NIM"
                className="px-3.5 py-2 rounded-2xl border border-sky-200 bg-sky-50/25 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <input
                type="text"
                required
                value={mhsNama}
                onChange={(e) => setMhsNama(e.target.value)}
                placeholder="Nama Mahasiswa"
                className="px-3.5 py-2 rounded-2xl border border-sky-200 bg-sky-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <input
                type="text"
                required
                value={mhsKelas}
                onChange={(e) => setMhsKelas(e.target.value)}
                placeholder="Kelas"
                className="px-3.5 py-2 rounded-2xl border border-sky-200 bg-sky-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <button
                type="submit"
                className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Tambah Mahasiswa</span>
              </button>
            </form>

            <div className="border border-sky-200 rounded-2xl divide-y divide-sky-100 max-h-96 overflow-y-auto bg-white">
              {mahasiswaList.map((m, idx) => (
                <div
                  key={m.mahasiswa_id}
                  className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-sky-50/40"
                >
                  <div className="min-w-0">
                    <span className="font-mono-tabular text-xs font-semibold text-sky-600 mr-2">{idx + 1}.</span>
                    <span className="font-bold text-slate-900">{m.nama}</span>
                    <span className="text-xs text-slate-600 font-mono-tabular ml-2">
                      {m.nim} · {m.kelas}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMahasiswa(m.mahasiswa_id)}
                    aria-label={`Hapus ${m.nama}`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Kelompok & Anggota */}
        <section className="bg-white/95 border border-emerald-200 rounded-3xl p-6 space-y-5 pastel-card">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-700" />
            <h2 className="font-display text-base font-extrabold text-emerald-950">
              👥 Kelompok & Anggota Kelompok
            </h2>
          </div>

          <form
            onSubmit={handleAddKelompok}
            className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50/80 to-sky-50/70 border border-emerald-200 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={grpMkId || mataKuliahList[0]?.mata_kuliah_id || 0}
                onChange={(e) => setGrpMkId(Number(e.target.value))}
                className="px-3.5 py-2.5 rounded-2xl border border-emerald-200 bg-white text-sm"
              >
                {mataKuliahList.map((mk) => (
                  <option key={mk.mata_kuliah_id} value={mk.mata_kuliah_id}>
                    {mk.kode_mata_kuliah} — {mk.nama_mata_kuliah}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={grpNama}
                onChange={(e) => setGrpNama(e.target.value)}
                placeholder="Nama/Nomor Kelompok (mis. Kelompok 4)"
                className="px-3.5 py-2.5 rounded-2xl border border-emerald-200 bg-white text-sm"
              />
            </div>

            <div>
              <p className="text-xs font-bold text-emerald-950 mb-2">
                Pilih Anggota Kelompok ({grpMembers.length} dipilih):
              </p>
              <div className="flex flex-wrap gap-2">
                {mahasiswaList.map((m) => {
                  const selected = grpMembers.includes(m.mahasiswa_id);
                  return (
                    <button
                      key={m.mahasiswa_id}
                      type="button"
                      onClick={() =>
                        setGrpMembers((prev) =>
                          prev.includes(m.mahasiswa_id)
                            ? prev.filter((id) => id !== m.mahasiswa_id)
                            : [...prev, m.mahasiswa_id]
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                          : 'bg-white border-emerald-200 text-slate-800 hover:bg-emerald-50'
                      }`}
                    >
                      {m.nama}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Simpan Kelompok Baru
            </button>
          </form>

          <div className="border border-emerald-200 rounded-2xl divide-y divide-emerald-100 bg-white">
            {kelompokList.map((g) => (
              <div key={g.kelompok_id} className="px-4 py-3 flex items-start justify-between gap-4 hover:bg-emerald-50/35">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {g.nama_kelompok}{' '}
                    <span className="text-xs font-medium text-violet-700">
                      · {g.kode_mata_kuliah} — {g.nama_mata_kuliah}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Anggota: {g.anggota.map((a) => `${a.nama} (${a.nim})`).join(', ') || 'Belum ada anggota'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteKelompok(g.kelompok_id)}
                  aria-label={`Hapus ${g.nama_kelompok}`}
                  className="p-1.5 text-slate-400 hover:text-rose-600 shrink-0 rounded-xl hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // activeSection === 'schedules' (Halaman Pengelolaan Jadwal Presentasi)
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-sky-50 via-violet-50 to-pink-50 border border-sky-200 rounded-3xl p-5 sm:p-6 pastel-card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            🗓️ Pengelolaan Jadwal Presentasi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tambah, edit, hapus, dan perbarui status seluruh jadwal presentasi kelas MPI 3A.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-white/90 border border-sky-200 rounded-2xl">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-colors ${
                viewMode === 'list' ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-700 hover:bg-sky-50'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Daftar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-colors ${
                viewMode === 'calendar' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-700 hover:bg-violet-50'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Kalender</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAddJadwal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white text-xs font-bold hover:from-pink-600 hover:to-rose-600 shadow-sm shadow-pink-200 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jadwal ✨</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-medium">
          {actionError}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white/95 border border-violet-200 rounded-3xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 pastel-card">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-violet-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari materi, mata kuliah, kelompok, atau nama mahasiswa..."
            className="w-full pl-10 pr-3.5 py-2 rounded-2xl border border-violet-200 bg-violet-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
          />
        </div>

        <select
          value={filterCourse}
          onChange={(e) => setFilterCourse(Number(e.target.value))}
          className="px-3.5 py-2 rounded-2xl border border-sky-200 bg-sky-50/30 text-sm font-medium text-slate-800"
        >
          <option value={0}>Semua Mata Kuliah</option>
          {mataKuliahList.map((mk) => (
            <option key={mk.mata_kuliah_id} value={mk.mata_kuliah_id}>
              {mk.kode_mata_kuliah} — {mk.nama_mata_kuliah}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-pink-50 border border-pink-200 rounded-2xl shrink-0">
          {(['ALL', 'Belum', 'Selesai'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap ${
                filterStatus === st
                  ? st === 'Belum'
                    ? 'bg-rose-500 text-white shadow-xs'
                    : st === 'Selesai'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-pink-500 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              {st === 'ALL' ? 'Semua' : st}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <CalendarView schedules={filteredSchedules} onSelectJadwal={onSelectJadwal} />
      ) : filteredSchedules.length === 0 ? (
        <div className="bg-white/95 border border-pink-200 rounded-3xl p-10 text-center pastel-card">
          <p className="text-sm font-semibold text-slate-700">Tidak ada jadwal presentasi yang sesuai filter.</p>
          <button
            type="button"
            onClick={onOpenAddJadwal}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white text-xs font-bold hover:from-pink-600 hover:to-rose-600"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jadwal Baru ✨</span>
          </button>
        </div>
      ) : (
        <div className="bg-white/95 border border-sky-200 rounded-3xl overflow-hidden pastel-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-sky-200 bg-gradient-to-r from-sky-100/80 via-violet-50 to-pink-50 text-xs font-bold text-slate-800">
                  <th className="py-3.5 px-4">Tanggal & Waktu</th>
                  <th className="py-3.5 px-4">Mata Kuliah & Kelompok</th>
                  <th className="py-3.5 px-4">Materi & Anggota</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {filteredSchedules.map((item, idx) => (
                  <tr
                    key={item.jadwal_id}
                    className={idx % 2 === 0 ? 'bg-white hover:bg-sky-50/50' : 'bg-pink-50/20 hover:bg-violet-50/50'}
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      <p className="font-semibold text-slate-900">{formatTanggalSingkat(item.tanggal)}</p>
                      <p className="text-xs text-slate-600 font-mono-tabular mt-0.5">
                        {item.waktu_mulai} – {item.waktu_selesai}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <p className="font-bold text-slate-900">{item.nama_mata_kuliah}</p>
                      <p className="text-xs text-violet-700 font-medium mt-0.5">
                        <span className="font-mono-tabular font-bold">{item.kode_mata_kuliah}</span> ·{' '}
                        {item.nama_kelompok}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-sm">
                      <button
                        type="button"
                        onClick={() => onSelectJadwal(item)}
                        className="text-left font-bold text-slate-900 hover:text-pink-600 transition-colors"
                      >
                        {item.materi}
                      </button>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">
                        {item.anggota.map((a) => a.nama).join(', ')}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(item)}
                        title="Klik untuk ubah status"
                        className="cursor-pointer"
                      >
                        <StatusMarker status={item.status} />
                      </button>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      {confirmDeleteId === item.jadwal_id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteSchedule(item.jadwal_id)}
                            className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenEditJadwal(item)}
                            aria-label="Edit jadwal"
                            className="p-2 rounded-xl text-sky-700 hover:bg-sky-100"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.jadwal_id)}
                            aria-label="Hapus jadwal"
                            className="p-2 rounded-xl text-rose-600 hover:bg-rose-100"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
