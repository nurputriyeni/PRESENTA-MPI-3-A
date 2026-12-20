import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, CheckCircle2, Clock, LayoutList, Search, User } from 'lucide-react';
import type { JadwalPresentasi, Mahasiswa } from '../types';
import { formatTanggalIndonesia } from '../utils/format';
import { CalendarView } from './CalendarView';
import { StatusMarker } from './StatusMarker';

interface StudentDashboardProps {
  currentMahasiswa: Mahasiswa | null;
  allMahasiswa: Mahasiswa[];
  allSchedules: JadwalPresentasi[];
  onSelectJadwal: (jadwal: JadwalPresentasi) => void;
}

export function StudentDashboard({
  currentMahasiswa,
  allMahasiswa,
  allSchedules,
  onSelectJadwal,
}: StudentDashboardProps) {
  const [selectedMahasiswaId, setSelectedMahasiswaId] = useState<number>(
    currentMahasiswa?.mahasiswa_id || allMahasiswa[0]?.mahasiswa_id || 0
  );
  const [nameSearch, setNameSearch] = useState('');
  const [viewMode, setViewMode] = useState<'split' | 'calendar'>('split');

  const matchingStudents = useMemo(() => {
    const q = nameSearch.trim().toLowerCase();
    if (!q) return allMahasiswa;
    return allMahasiswa.filter(
      (m) => m.nama.toLowerCase().includes(q) || m.nim.toLowerCase().includes(q)
    );
  }, [allMahasiswa, nameSearch]);

  const activeStudent =
    allMahasiswa.find((m) => m.mahasiswa_id === selectedMahasiswaId) || currentMahasiswa || null;

  // Schedules across all courses for the selected/logged-in student
  const personalSchedules = useMemo(() => {
    if (!activeStudent) return [];
    return allSchedules.filter((s) =>
      s.anggota.some((a) => a.mahasiswa_id === activeStudent.mahasiswa_id)
    );
  }, [allSchedules, activeStudent]);

  const belumList = personalSchedules.filter((s) => s.status === 'Belum');
  const selesaiList = personalSchedules.filter((s) => s.status === 'Selesai');

  return (
    <div className="space-y-6">
      {/* Header & View Toggle */}
      <div className="bg-gradient-to-r from-sky-50 via-pink-50 to-amber-50 border border-sky-200 rounded-3xl p-5 sm:p-6 pastel-card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            🗓️ Jadwal Presentasi Pribadi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Seluruh jadwal presentasi lintas mata kuliah yang melibatkan keanggotaan kelompok Anda di MPI 3A.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1.5 bg-white/90 border border-sky-200 rounded-2xl">
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-colors ${
              viewMode === 'split' ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-700 hover:bg-sky-50'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>Daftar Terpisah</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-colors ${
              viewMode === 'calendar' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-700 hover:bg-violet-50'
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Kalender</span>
          </button>
        </div>
      </div>

      {/* Student Search / Picker */}
      <section className="bg-white/95 border border-violet-200 rounded-3xl p-5 sm:p-6 pastel-card">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5">
            <label className="block text-xs font-bold text-violet-950 mb-1.5">
              🔍 Cari Nama Mahasiswa
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-violet-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={nameSearch}
                onChange={(e) => {
                  const val = e.target.value;
                  setNameSearch(val);
                  const firstMatch = allMahasiswa.find(
                    (m) =>
                      m.nama.toLowerCase().includes(val.trim().toLowerCase()) ||
                      m.nim.toLowerCase().includes(val.trim().toLowerCase())
                  );
                  if (firstMatch && val.trim()) {
                    setSelectedMahasiswaId(firstMatch.mahasiswa_id);
                  }
                }}
                placeholder="Ketik nama atau NIM..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-violet-200 bg-violet-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>
          </div>

          <div className="lg:col-span-5">
            <label className="block text-xs font-bold text-sky-950 mb-1.5">
              🎓 Pilih Nama yang Ditampilkan
            </label>
            <select
              value={selectedMahasiswaId}
              onChange={(e) => setSelectedMahasiswaId(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-sky-200 bg-sky-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
              {matchingStudents.map((m) => (
                <option key={m.mahasiswa_id} value={m.mahasiswa_id}>
                  {m.nama} ({m.nim} · {m.kelas})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            {currentMahasiswa && selectedMahasiswaId !== currentMahasiswa.mahasiswa_id && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMahasiswaId(currentMahasiswa.mahasiswa_id);
                  setNameSearch('');
                }}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-pink-300 bg-pink-100 text-xs font-bold text-pink-900 hover:bg-pink-200 whitespace-nowrap"
              >
                Jadwal Saya ✨
              </button>
            )}
          </div>
        </div>

        {activeStudent && (
          <div className="mt-4 pt-4 border-t border-violet-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
              <span>
                Menampilkan jadwal untuk <strong className="text-slate-900">{activeStudent.nama}</strong> ·{' '}
                <span className="font-mono-tabular font-semibold text-violet-700">{activeStudent.nim}</span> ·{' '}
                {activeStudent.kelas}
              </span>
            </div>
            <div className="flex items-center gap-4 tabular-nums">
              <span className="text-rose-700 font-bold">{belumList.length} Belum</span>
              <span className="text-emerald-700 font-bold">{selesaiList.length} Selesai</span>
            </div>
          </div>
        )}
      </section>

      {viewMode === 'calendar' ? (
        <CalendarView schedules={personalSchedules} onSelectJadwal={onSelectJadwal} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Belum Dipresentasikan (Merah) */}
          <section className="bg-white/95 border border-rose-200 rounded-3xl overflow-hidden pastel-card">
            <div className="px-5 py-4 bg-gradient-to-r from-rose-100/90 to-pink-100/80 border-b border-rose-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-rose-700" />
                <h2 className="font-display text-base font-extrabold text-rose-950">
                  Belum Dipresentasikan
                </h2>
              </div>
              <span className="text-xs font-mono-tabular font-bold text-rose-800">
                {belumList.length} jadwal
              </span>
            </div>

            {belumList.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-600">
                🌟 Tidak ada tanggungan presentasi yang belum dilaksanakan.
              </div>
            ) : (
              <div className="divide-y divide-rose-100">
                {belumList.map((item) => (
                  <button
                    key={item.jadwal_id}
                    type="button"
                    onClick={() => onSelectJadwal(item)}
                    className="w-full text-left p-5 hover:bg-rose-50/50 transition-colors block"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <span className="text-xs font-medium text-slate-600">
                        <span className="font-mono-tabular font-bold text-violet-700">{item.kode_mata_kuliah}</span>{' '}
                        · {item.nama_mata_kuliah}
                      </span>
                      <StatusMarker status={item.status} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mb-1.5">{item.materi}</h3>
                    <p className="text-xs text-slate-700">
                      🗓️ {formatTanggalIndonesia(item.tanggal)} · ⏰{' '}
                      <span className="font-mono-tabular font-medium">
                        {item.waktu_mulai}–{item.waktu_selesai}
                      </span>{' '}
                      WIB
                    </p>
                    <p className="text-xs text-slate-600 mt-1.5">
                      👥 {item.nama_kelompok} · Anggota: {item.anggota.map((a) => a.nama).join(', ')}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Sudah Dipresentasikan / Selesai (Hijau) */}
          <section className="bg-white/95 border border-emerald-200 rounded-3xl overflow-hidden pastel-card">
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-100/90 to-teal-100/80 border-b border-emerald-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <h2 className="font-display text-base font-extrabold text-emerald-950">
                  Sudah Selesai
                </h2>
              </div>
              <span className="text-xs font-mono-tabular font-bold text-emerald-800">
                {selesaiList.length} jadwal
              </span>
            </div>

            {selesaiList.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-600">
                Belum ada riwayat presentasi yang ditandai selesai.
              </div>
            ) : (
              <div className="divide-y divide-emerald-100">
                {selesaiList.map((item) => (
                  <button
                    key={item.jadwal_id}
                    type="button"
                    onClick={() => onSelectJadwal(item)}
                    className="w-full text-left p-5 hover:bg-emerald-50/50 transition-colors block"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <span className="text-xs font-medium text-slate-600">
                        <span className="font-mono-tabular font-bold text-emerald-700">{item.kode_mata_kuliah}</span>{' '}
                        · {item.nama_mata_kuliah}
                      </span>
                      <StatusMarker status={item.status} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mb-1.5">{item.materi}</h3>
                    <p className="text-xs text-slate-700">
                      🗓️ {formatTanggalIndonesia(item.tanggal)} · ⏰{' '}
                      <span className="font-mono-tabular font-medium">
                        {item.waktu_mulai}–{item.waktu_selesai}
                      </span>{' '}
                      WIB
                    </p>
                    <p className="text-xs text-slate-600 mt-1.5">
                      👥 {item.nama_kelompok} · Anggota: {item.anggota.map((a) => a.nama).join(', ')}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
