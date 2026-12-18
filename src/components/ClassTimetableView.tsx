import { useMemo, useState } from 'react';
import { BookOpen, CalendarPlus, Clock, MapPin, Search, UserCheck, Users } from 'lucide-react';
import type { Mahasiswa, MataKuliah } from '../types';

interface ClassTimetableViewProps {
  isAdmin: boolean;
  mataKuliahList: MataKuliah[];
  mahasiswaList: Mahasiswa[];
  onScheduleForCourse?: (mataKuliah: MataKuliah) => void;
}

const HARI_URUTAN = ['Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at"];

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Jadwal Kuliah & Absen Kelas MPI 3A
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manajemen Pendidikan Islam (A) Semester 3 Tahun 2026 · {mataKuliahList.length} mata kuliah &{' '}
            {mahasiswaList.length} mahasiswa terdaftar.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('jadwal-kuliah')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'jadwal-kuliah' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Jadwal Kuliah ({mataKuliahList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('absen-mahasiswa')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'absen-mahasiswa' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Absen Mahasiswa ({mahasiswaList.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'jadwal-kuliah' ? (
        <div className="space-y-4">
          {groupedByDay.map((day) => (
            <section key={day.hari} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900">{day.hari}</h2>
                <span className="text-xs font-mono-tabular text-slate-500">
                  {day.courses.length} mata kuliah
                </span>
              </div>

              {day.courses.length === 0 ? (
                <div className="px-5 py-4 text-xs text-slate-500 italic">
                  Tidak ada jadwal perkuliahan pada hari {day.hari}.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {day.courses.map((mk) => (
                    <div
                      key={mk.mata_kuliah_id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono-tabular font-semibold text-blue-700">
                            {mk.kode_mata_kuliah}
                          </span>
                          {mk.jam_ke && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">Jam ke-{mk.jam_ke}</span>
                            </>
                          )}
                          {mk.waktu_mulai_kuliah && mk.waktu_selesai_kuliah && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono-tabular font-medium text-slate-700">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                {mk.waktu_mulai_kuliah} – {mk.waktu_selesai_kuliah} WIB
                              </span>
                            </>
                          )}
                          {mk.ruang && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                Ruang {mk.ruang}
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="font-display text-base font-bold text-slate-900">
                          {mk.nama_mata_kuliah}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          {mk.dosen_pengampu && (
                            <span>
                              Dosen: <strong className="font-medium text-slate-800">{mk.dosen_pengampu}</strong>
                            </span>
                          )}
                          {mk.pj_mata_kuliah && (
                            <span>
                              PJ MK: <strong className="font-medium text-slate-800">{mk.pj_mata_kuliah}</strong>
                            </span>
                          )}
                        </div>
                      </div>

                      {isAdmin && onScheduleForCourse && (
                        <button
                          type="button"
                          onClick={() => onScheduleForCourse(mk)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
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
          ))}

          {unscheduledCourses.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900">Mata Kuliah Lainnya</h2>
                <span className="text-xs font-mono-tabular text-slate-500">
                  {unscheduledCourses.length} mata kuliah
                </span>
              </div>
              <div className="divide-y divide-slate-200">
                {unscheduledCourses.map((mk) => (
                  <div key={mk.mata_kuliah_id} className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-mono-tabular font-semibold text-blue-700">
                        {mk.kode_mata_kuliah}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mt-0.5">{mk.nama_mata_kuliah}</h3>
                    </div>
                    {isAdmin && onScheduleForCourse && (
                      <button
                        type="button"
                        onClick={() => onScheduleForCourse(mk)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 whitespace-nowrap"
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
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Daftar Absen Mahasiswa Kelas MPI 3A
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan {filteredStudents.length} dari {mahasiswaList.length} mahasiswa terdaftar.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Cari nama atau NIM..."
                className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-14">No</th>
                  <th className="py-3 px-4">NIM</th>
                  <th className="py-3 px-4">Nama Mahasiswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Status Akun</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredStudents.map((m, idx) => (
                  <tr key={m.mahasiswa_id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-tabular text-slate-500">{idx + 1}.</td>
                    <td className="py-3 px-4 font-mono-tabular font-medium text-slate-800">{m.nim}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{m.nama}</td>
                    <td className="py-3 px-4 text-slate-600">{m.kelas}</td>
                    <td className="py-3 px-4">
                      {m.has_password === 1 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Belum aktivasi sandi</span>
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
