import { useMemo, useState } from 'react';
import { BookOpen, CalendarPlus, Clock, GraduationCap, MapPin, Search, Star, UserCheck, Users } from 'lucide-react';
import type { Mahasiswa, MataKuliah } from '../types';

interface ClassTimetableViewProps {
  isAdmin: boolean;
  mataKuliahList: MataKuliah[];
  mahasiswaList: Mahasiswa[];
  onScheduleForCourse?: (mataKuliah: MataKuliah) => void;
}

const HARI_URUTAN = ['Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at"];

const DAY_THEMES: Record<
  string,
  {
    emoji: string;
    cardBorder: string;
    cardBg: string;
    headerBg: string;
    headerText: string;
    countText: string;
    codeText: string;
    rowHover: string;
    btnClass: string;
    iconBg: string;
  }
> = {
  Senin: {
    emoji: '🌸',
    cardBorder: 'border-pink-200',
    cardBg: 'bg-white/95',
    headerBg: 'bg-gradient-to-r from-pink-100 via-rose-100/90 to-pink-50',
    headerText: 'text-pink-950',
    countText: 'text-pink-800',
    codeText: 'text-pink-700',
    rowHover: 'hover:bg-pink-50/70',
    btnClass: 'border-pink-300 bg-pink-100 text-pink-900 hover:bg-pink-200/80',
    iconBg: 'bg-pink-100 text-pink-700',
  },
  Selasa: {
    emoji: '🩵',
    cardBorder: 'border-sky-200',
    cardBg: 'bg-white/95',
    headerBg: 'bg-gradient-to-r from-sky-100 via-blue-100/90 to-sky-50',
    headerText: 'text-sky-950',
    countText: 'text-sky-800',
    codeText: 'text-sky-700',
    rowHover: 'hover:bg-sky-50/70',
    btnClass: 'border-sky-300 bg-sky-100 text-sky-900 hover:bg-sky-200/80',
    iconBg: 'bg-sky-100 text-sky-700',
  },
  Rabu: {
    emoji: '🌿',
    cardBorder: 'border-emerald-200',
    cardBg: 'bg-white/95',
    headerBg: 'bg-gradient-to-r from-emerald-100 via-teal-100/85 to-emerald-50',
    headerText: 'text-emerald-950',
    countText: 'text-emerald-800',
    codeText: 'text-emerald-700',
    rowHover: 'hover:bg-emerald-50/70',
    btnClass: 'border-emerald-300 bg-emerald-100 text-emerald-900 hover:bg-emerald-200/80',
    iconBg: 'bg-emerald-100 text-emerald-700',
  },
  Kamis: {
    emoji: '💜',
    cardBorder: 'border-violet-200',
    cardBg: 'bg-white/95',
    headerBg: 'bg-gradient-to-r from-violet-100 via-purple-100/90 to-violet-50',
    headerText: 'text-violet-950',
    countText: 'text-violet-800',
    codeText: 'text-violet-700',
    rowHover: 'hover:bg-violet-50/70',
    btnClass: 'border-violet-300 bg-violet-100 text-violet-900 hover:bg-violet-200/80',
    iconBg: 'bg-violet-100 text-violet-700',
  },
  "Jum'at": {
    emoji: '🌟',
    cardBorder: 'border-amber-200',
    cardBg: 'bg-amber-50/40',
    headerBg: 'bg-gradient-to-r from-amber-100 via-yellow-100/90 to-amber-50',
    headerText: 'text-amber-950',
    countText: 'text-amber-800',
    codeText: 'text-amber-700',
    rowHover: 'hover:bg-amber-50/80',
    btnClass: 'border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200/80',
    iconBg: 'bg-amber-100 text-amber-700',
  },
};

export function ClassTimetableView({
  isAdmin,
  mataKuliahList,
  mahasiswaList,
  onScheduleForCourse,
}: ClassTimetableViewProps) {
  const [activeTab, setActiveTab] = useState<'jadwal-kuliah' | 'absen-mahasiswa'>('jadwal-kuliah');
  const [studentSearch, setStudentSearch] = useState('');

  const groupedByDay = useMemo(() => {
    return HARI_URUTAN.map((hari) => ({
      hari,
      courses: mataKuliahList.filter(
        (mk) => mk.hari.toLowerCase() === hari.toLowerCase() || (hari === "Jum'at" && mk.hari.toLowerCase() === 'jumat')
      ),
    }));
  }, [mataKuliahList]);

  const unscheduledCourses = useMemo(
    () =>
      mataKuliahList.filter(
        (mk) => !HARI_URUTAN.some((h) => h.toLowerCase() === mk.hari.toLowerCase()) && mk.hari.toLowerCase() !== 'jumat'
      ),
    [mataKuliahList]
  );

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return mahasiswaList;
    return mahasiswaList.filter(
      (m) =>
        m.nama.toLowerCase().includes(q) ||
        m.nim.toLowerCase().includes(q) ||
        m.kelas.toLowerCase().includes(q)
    );
  }, [mahasiswaList, studentSearch]);

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-violet-50 via-pink-50 to-sky-50 border border-violet-200/80 rounded-3xl p-5 sm:p-6 pastel-card flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-700 mb-1">
            <GraduationCap className="w-4 h-4 text-pink-600" />
            <span>Manajemen Pendidikan Islam (A) · Semester 3 · Tahun 2026 ⭐</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            📚 Jadwal Kuliah & Absen Kelas MPI 3A
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {mataKuliahList.length} mata kuliah aktif & {mahasiswaList.length} mahasiswa terdaftar.
          </p>
        </div>

        <div className="relative grid grid-cols-2 p-1.5 bg-white/90 border border-violet-200/80 rounded-2xl shadow-xs">
          <span
            aria-hidden="true"
            className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-xl shadow-sm transition-all duration-300 ease-out ${
              activeTab === 'jadwal-kuliah'
                ? 'translate-x-0 bg-gradient-to-r from-violet-600 to-purple-500 shadow-violet-200'
                : 'translate-x-full bg-gradient-to-r from-sky-600 to-blue-500 shadow-sky-200'
            }`}
          />
          <button
            type="button"
            onClick={() => setActiveTab('jadwal-kuliah')}
            className={`relative z-10 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-colors duration-200 whitespace-nowrap ${
              activeTab === 'jadwal-kuliah'
                ? 'text-white'
                : 'text-violet-900 hover:text-violet-950'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Jadwal Kuliah ({mataKuliahList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('absen-mahasiswa')}
            className={`relative z-10 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-colors duration-200 whitespace-nowrap ${
              activeTab === 'absen-mahasiswa'
                ? 'text-white'
                : 'text-sky-900 hover:text-sky-950'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Absen Mahasiswa ({mahasiswaList.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'jadwal-kuliah' ? (
        <div className="space-y-5 animate-page-enter">
          {groupedByDay.map((day, dayIdx) => {
            const theme = DAY_THEMES[day.hari] || DAY_THEMES.Senin;
            return (
              <section
                key={day.hari}
                style={{ animationDelay: `${dayIdx * 70}ms` }}
                className={`${theme.cardBg} border ${theme.cardBorder} rounded-3xl overflow-hidden pastel-card animate-card-rise`}
              >
                <div
                  className={`px-5 py-3.5 ${theme.headerBg} border-b ${theme.cardBorder} flex items-center justify-between`}
                >
                  <h2 className={`font-display text-base font-extrabold ${theme.headerText} flex items-center gap-2`}>
                    <span aria-hidden="true">{theme.emoji}</span>
                    <span>{day.hari}</span>
                  </h2>
                  <span className={`text-xs font-mono-tabular font-bold ${theme.countText}`}>
                    {day.courses.length} mata kuliah
                  </span>
                </div>

                {day.courses.length === 0 ? (
                  <div className="px-5 py-5 text-sm text-amber-900 flex items-center gap-2 bg-amber-50/50">
                    <Star className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Tidak ada jadwal perkuliahan pada hari {day.hari} (Hari kosong).</span>
                  </div>
                ) : (
                  <div className={`divide-y ${theme.cardBorder}`}>
                    {day.courses.map((mk, courseIdx) => (
                      <div
                        key={mk.mata_kuliah_id}
                        style={{ animationDelay: `${dayIdx * 70 + courseIdx * 55}ms` }}
                        className={`p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all duration-200 hover:scale-[1.01] hover:shadow-md hover:shadow-violet-200/40 animate-card-rise ${theme.rowHover}`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <div
                            className={`w-10 h-10 rounded-2xl ${theme.iconBg} flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200`}
                          >
                            <BookOpen className="w-5 h-5" />
                          </div>

                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                              <span className={`font-mono-tabular font-bold ${theme.codeText}`}>
                                {mk.kode_mata_kuliah}
                              </span>
                              {mk.jam_ke && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-tabular font-medium">Jam ke-{mk.jam_ke}</span>
                                </>
                              )}
                              {mk.waktu_mulai_kuliah && mk.waktu_selesai_kuliah && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-slate-800">
                                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                                    {mk.waktu_mulai_kuliah} – {mk.waktu_selesai_kuliah} WIB
                                  </span>
                                </>
                              )}
                              {mk.ruang && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                                    <MapPin className="w-3.5 h-3.5 text-slate-500" />
                                    Ruang {mk.ruang}
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="font-display text-base font-bold text-slate-900">
                              {mk.nama_mata_kuliah}
                            </h3>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                              {mk.dosen_pengampu && (
                                <span>
                                  👩‍🏫 Dosen: <strong className="font-semibold text-slate-900">{mk.dosen_pengampu}</strong>
                                </span>
                              )}
                              {mk.pj_mata_kuliah && (
                                <span>
                                  ⭐ PJ MK: <strong className="font-semibold text-slate-900">{mk.pj_mata_kuliah}</strong>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {isAdmin && onScheduleForCourse && (
                          <button
                            type="button"
                            onClick={() => onScheduleForCourse(mk)}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${theme.btnClass}`}
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>Jadwalkan Presentasi</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}

          {unscheduledCourses.length > 0 && (
            <section className="bg-white/95 border border-violet-200 rounded-3xl overflow-hidden pastel-card">
              <div className="px-5 py-3.5 bg-violet-100/80 border-b border-violet-200 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-violet-950">📖 Mata Kuliah Lainnya</h2>
                <span className="text-xs font-mono-tabular font-semibold text-violet-800">
                  {unscheduledCourses.length} mata kuliah
                </span>
              </div>
              <div className="divide-y divide-violet-100">
                {unscheduledCourses.map((mk) => (
                  <div key={mk.mata_kuliah_id} className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-mono-tabular font-semibold text-violet-700">
                        {mk.kode_mata_kuliah}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mt-0.5">{mk.nama_mata_kuliah}</h3>
                    </div>
                    {isAdmin && onScheduleForCourse && (
                      <button
                        type="button"
                        onClick={() => onScheduleForCourse(mk)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-pink-300 bg-pink-100 text-pink-900 text-xs font-bold hover:bg-pink-200 whitespace-nowrap"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Jadwalkan Presentasi</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <section className="bg-white/95 border border-sky-200 rounded-3xl overflow-hidden pastel-card animate-page-enter">
          <div className="px-5 py-4 bg-gradient-to-r from-sky-100/90 via-violet-50 to-pink-50 border-b border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-sky-950 flex items-center gap-2">
                <span>🎓 Daftar Absen Mahasiswa Kelas MPI 3A</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Menampilkan {filteredStudents.length} dari {mahasiswaList.length} mahasiswa terdaftar.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Cari nama atau NIM..."
                className="w-full pl-9 pr-3.5 py-2 rounded-2xl border border-sky-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-sky-200 bg-sky-50/90 text-xs font-bold text-sky-950">
                  <th className="py-3.5 px-4 w-14">No</th>
                  <th className="py-3.5 px-4">NIM</th>
                  <th className="py-3.5 px-4">Nama Mahasiswa</th>
                  <th className="py-3.5 px-4">Kelas</th>
                  <th className="py-3.5 px-4">Status Akun</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {filteredStudents.map((m, idx) => (
                  <tr
                    key={m.mahasiswa_id}
                    style={{ animationDelay: `${Math.min(idx * 25, 450)}ms` }}
                    className={`animate-row-fade transition-colors duration-200 ${
                      idx % 2 === 0
                        ? 'bg-white hover:bg-sky-100/70'
                        : 'bg-pink-50/30 hover:bg-violet-100/65'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-violet-700">{idx + 1}.</td>
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-sky-900">{m.nim}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{m.nama}</td>
                    <td className="py-3 px-4 text-slate-700 font-medium">{m.kelas}</td>
                    <td className="py-3 px-4">
                      {m.has_password === 1 ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-xl border border-emerald-200">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-amber-900 bg-amber-100/70 px-2.5 py-1 rounded-xl border border-amber-200">
                          Belum aktivasi sandi
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
