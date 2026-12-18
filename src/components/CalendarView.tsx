import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { JadwalPresentasi } from '../types';
import { BULAN_LIST, formatTanggalIndonesia } from '../utils/format';
import { StatusMarker } from './StatusMarker';

interface CalendarViewProps {
  schedules: JadwalPresentasi[];
  onSelectJadwal: (jadwal: JadwalPresentasi) => void;
}

const HARI_SINGKAT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function CalendarView({ schedules, onSelectJadwal }: CalendarViewProps) {
  // Default month to first upcoming schedule or current month
  const initialDate = useMemo(() => {
    const upcoming = schedules.find((s) => s.status === 'Belum') || schedules[0];
    if (upcoming) {
      const [y, m] = upcoming.tanggal.split('-').map(Number);
      if (y && m) return new Date(y, m - 1, 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [schedules.length]);

  const [cursor, setCursor] = useState<Date>(initialDate);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Monday = 0 ... Sunday = 6
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;

  const byDate = useMemo(() => {
    const map = new Map<string, JadwalPresentasi[]>();
    for (const s of schedules) {
      const list = map.get(s.tanggal) || [];
      list.push(s);
      map.set(s.tanggal, list);
    }
    return map;
  }, [schedules]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthSchedules = schedules.filter((s) => s.tanggal.startsWith(monthPrefix));

  const cells: Array<{ day: number | null; ymd: string | null }> = [];
  for (let i = 0; i < firstDayOffset; i++) {
    cells.push({ day: null, ymd: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, ymd });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null, ymd: null });
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Calendar Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">
            {BULAN_LIST[month]} {year}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {monthSchedules.length} jadwal tercatat pada bulan ini
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-600" />
              <span>Belum</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
              <span>Selesai</span>
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              aria-label="Bulan sebelumnya"
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              aria-label="Bulan berikutnya"
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Desktop / Tablet Grid */}
      <div className="hidden md:block">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {HARI_SINGKAT.map((h) => (
            <div key={h} className="px-3 py-2 text-xs font-semibold text-slate-600 text-center">
              {h}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
          {cells.map((cell, idx) => {
            const items = cell.ymd ? byDate.get(cell.ymd) || [] : [];
            return (
              <div
                key={idx}
                className={`min-h-[112px] p-2 ${cell.day ? 'bg-white' : 'bg-slate-50/70'}`}
              >
                {cell.day && (
                  <>
                    <div className="text-xs font-mono-tabular font-semibold text-slate-700 mb-1.5">
                      {cell.day}
                    </div>
                    <div className="space-y-1.5">
                      {items.map((item) => {
                        const isDone = item.status === 'Selesai';
                        return (
                          <button
                            key={item.jadwal_id}
                            type="button"
                            onClick={() => onSelectJadwal(item)}
                            className={`w-full text-left p-1.5 rounded-md border text-[11px] leading-snug transition-colors ${
                              isDone
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                                : 'bg-red-50 border-red-200 text-red-900 hover:bg-red-100'
                            }`}
                          >
                            <div className="font-mono-tabular font-semibold truncate">
                              {item.waktu_mulai} · {item.kode_mata_kuliah}
                            </div>
                            <div className="truncate font-medium">{item.nama_kelompok}</div>
                            <div className="truncate opacity-80">{item.materi}</div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Agenda View */}
      <div className="md:hidden divide-y divide-slate-200">
        {monthSchedules.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Tidak ada jadwal presentasi pada bulan {BULAN_LIST[month]} {year}.
          </div>
        ) : (
          monthSchedules.map((item) => (
            <button
              key={item.jadwal_id}
              type="button"
              onClick={() => onSelectJadwal(item)}
              className="w-full text-left p-4 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 mb-1">
                  {formatTanggalIndonesia(item.tanggal)} · {item.waktu_mulai}
                </p>
                <p className="text-sm font-semibold text-slate-900 truncate">{item.materi}</p>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  {item.nama_mata_kuliah} · {item.nama_kelompok}
                </p>
              </div>
              <StatusMarker status={item.status} />
            </button>
          ))
        )}
      </div>
    </div>
  );
}
