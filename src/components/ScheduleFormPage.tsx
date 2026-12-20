import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Plus, Save, Search } from 'lucide-react';
import { api } from '../api';
import type { JadwalPresentasi, Kelompok, Mahasiswa, MataKuliah, PresentationStatus } from '../types';

interface ScheduleFormPageProps {
  editingJadwal: JadwalPresentasi | null;
  preselectedCourse?: MataKuliah | null;
  mataKuliahList: MataKuliah[];
  kelompokList: Kelompok[];
  mahasiswaList: Mahasiswa[];
  onCancel: () => void;
  onSaved: () => Promise<void>;
}

export function ScheduleFormPage({
  editingJadwal,
  preselectedCourse,
  mataKuliahList,
  kelompokList,
  mahasiswaList,
  onCancel,
  onSaved,
}: ScheduleFormPageProps) {
  const isEditing = Boolean(editingJadwal);
  const defaultCourse = !isEditing ? preselectedCourse || mataKuliahList[0] || null : null;

  const initialMk =
    editingJadwal?.mata_kuliah_id ||
    defaultCourse?.mata_kuliah_id ||
    0;

  const [mataKuliahId, setMataKuliahId] = useState<number>(initialMk);
  const [groupMode, setGroupMode] = useState<'existing' | 'new'>(isEditing ? 'existing' : 'existing');
  const [kelompokId, setKelompokId] = useState<number>(editingJadwal?.kelompok_id || 0);
  const [newKelompokName, setNewKelompokName] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<number[]>(
    editingJadwal ? editingJadwal.anggota.map((a) => a.mahasiswa_id) : []
  );

  const [materi, setMateri] = useState(editingJadwal?.materi || '');
  const [tanggal, setTanggal] = useState(editingJadwal?.tanggal || '2026-12-22');
  const [waktuMulai, setWaktuMulai] = useState(
    editingJadwal?.waktu_mulai || defaultCourse?.waktu_mulai_kuliah || '08:00'
  );
  const [waktuSelesai, setWaktuSelesai] = useState(
    editingJadwal?.waktu_selesai || defaultCourse?.waktu_selesai_kuliah || '09:40'
  );
  const [status, setStatus] = useState<PresentationStatus>(editingJadwal?.status || 'Belum');
  const [keterangan, setKeterangan] = useState(
    editingJadwal?.keterangan ||
      (defaultCourse?.ruang ? `Ruang ${defaultCourse.ruang}` : '')
  );

  // Quick add Mata Kuliah inline
  const [showNewMk, setShowNewMk] = useState(false);
  const [newMkNama, setNewMkNama] = useState('');
  const [newMkKode, setNewMkKode] = useState('');
  const [localMkList, setLocalMkList] = useState<MataKuliah[]>(mataKuliahList);

  const [memberSearch, setMemberSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLocalMkList(mataKuliahList);
    if (!isEditing && mataKuliahId === 0 && mataKuliahList.length > 0) {
      const target = preselectedCourse || mataKuliahList[0];
      setMataKuliahId(target.mata_kuliah_id);
      if (target.waktu_mulai_kuliah) setWaktuMulai(target.waktu_mulai_kuliah);
      if (target.waktu_selesai_kuliah) setWaktuSelesai(target.waktu_selesai_kuliah);
      setKeterangan(target.ruang ? `Ruang ${target.ruang}` : '');
    }
  }, [mataKuliahList, isEditing, mataKuliahId, preselectedCourse]);

  const selectedCourse = localMkList.find((mk) => mk.mata_kuliah_id === mataKuliahId);

  const groupsForCourse = kelompokList.filter((k) => k.mata_kuliah_id === mataKuliahId);

  useEffect(() => {
    if (isEditing) return;
    if (groupsForCourse.length > 0) {
      const stillValid = groupsForCourse.some((g) => g.kelompok_id === kelompokId);
      if (!stillValid) {
        setGroupMode('existing');
        const first = groupsForCourse[0];
        setKelompokId(first.kelompok_id);
        setSelectedMemberIds(first.anggota.map((a) => a.mahasiswa_id));
      }
    } else {
      setGroupMode('new');
      setKelompokId(0);
      setSelectedMemberIds([]);
    }
  }, [mataKuliahId, kelompokList]);

  function handleSelectExistingGroup(id: number) {
    setKelompokId(id);
    const grp = kelompokList.find((g) => g.kelompok_id === id);
    if (grp) {
      setSelectedMemberIds(grp.anggota.map((a) => a.mahasiswa_id));
    }
  }

  function toggleMember(mId: number) {
    setSelectedMemberIds((prev) =>
      prev.includes(mId) ? prev.filter((id) => id !== mId) : [...prev, mId]
    );
  }

  async function handleQuickAddMk() {
    if (!newMkNama.trim() || !newMkKode.trim()) {
      setError('Nama dan kode mata kuliah baru wajib diisi.');
      return;
    }
    setError('');
    try {
      const created = await api.createMataKuliah({
        nama_mata_kuliah: newMkNama.trim(),
        kode_mata_kuliah: newMkKode.trim().toUpperCase(),
      });
      setLocalMkList((prev) => [...prev, created]);
      setMataKuliahId(created.mata_kuliah_id);
      setShowNewMk(false);
      setNewMkNama('');
      setNewMkKode('');
      setGroupMode('new');
      setKelompokId(0);
      setSelectedMemberIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan mata kuliah.');
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!mataKuliahId) {
      setError('Pilih mata kuliah terlebih dahulu.');
      return;
    }
    if (groupMode === 'new' && !newKelompokName.trim()) {
      setError('Nama atau nomor kelompok wajib diisi.');
      return;
    }
    if (groupMode === 'existing' && !kelompokId) {
      setError('Pilih kelompok presentasi atau buat kelompok baru.');
      return;
    }
    if (selectedMemberIds.length === 0) {
      setError('Pilih minimal satu anggota kelompok mahasiswa.');
      return;
    }
    if (!materi.trim() || !tanggal || !waktuMulai || !waktuSelesai) {
      setError('Materi, tanggal, waktu mulai, dan waktu selesai wajib diisi.');
      return;
    }
    if (waktuSelesai <= waktuMulai) {
      setError('Waktu selesai harus lebih lambat dari waktu mulai.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && editingJadwal) {
        await api.updateJadwal(editingJadwal.jadwal_id, {
          kelompok_id: kelompokId,
          anggota_ids: selectedMemberIds,
          materi: materi.trim(),
          tanggal,
          waktu_mulai: waktuMulai,
          waktu_selesai: waktuSelesai,
          status,
          keterangan: keterangan.trim(),
        });
      } else {
        await api.createJadwal({
          kelompok_id: groupMode === 'existing' ? kelompokId : undefined,
          mata_kuliah_id: mataKuliahId,
          nama_kelompok: groupMode === 'new' ? newKelompokName.trim() : undefined,
          anggota_ids: selectedMemberIds,
          materi: materi.trim(),
          tanggal,
          waktu_mulai: waktuMulai,
          waktu_selesai: waktuSelesai,
          status,
          keterangan: keterangan.trim(),
        });
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal presentasi.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredStudents = mahasiswaList.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return m.nama.toLowerCase().includes(q) || m.nim.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6 bg-gradient-to-r from-pink-50 via-rose-50 to-violet-50 border border-pink-200 rounded-3xl p-5 sm:p-6 pastel-card">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-700 hover:text-pink-900 mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Daftar Jadwal</span>
        </button>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          {isEditing ? '✏️ Edit Jadwal Presentasi' : '✨ Tambah Jadwal Presentasi Baru'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Masukkan data presentasi yang diterima dari PJ Mata Kuliah ke basis data kelas MPI 3A.
        </p>
      </div>

      {error && (
        <div className="mb-5 p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-medium">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white/95 border border-violet-200 rounded-3xl p-6 sm:p-8 space-y-6 pastel-card"
      >
        {/* Mata Kuliah */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-bold text-violet-950">📚 Mata Kuliah</label>
            {!isEditing && (
              <button
                type="button"
                onClick={() => setShowNewMk((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-bold text-pink-700 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showNewMk ? 'Batal Tambah MK' : 'Tambah Mata Kuliah Baru'}</span>
              </button>
            )}
          </div>

          {showNewMk ? (
            <div className="p-4 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newMkKode}
                  onChange={(e) => setNewMkKode(e.target.value)}
                  placeholder="Kode MK (mis. AKM301)"
                  className="px-3.5 py-2.5 rounded-2xl border border-violet-200 bg-white text-sm font-mono-tabular"
                />
                <input
                  type="text"
                  value={newMkNama}
                  onChange={(e) => setNewMkNama(e.target.value)}
                  placeholder="Nama Mata Kuliah"
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-2xl border border-violet-200 bg-white text-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleQuickAddMk}
                className="px-4 py-2 rounded-2xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700"
              >
                Simpan Mata Kuliah
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <select
                value={mataKuliahId}
                disabled={isEditing}
                onChange={(e) => {
                  const nextId = Number(e.target.value);
                  setMataKuliahId(nextId);
                  const found = localMkList.find((mk) => mk.mata_kuliah_id === nextId);
                  if (found && !isEditing) {
                    if (found.waktu_mulai_kuliah) setWaktuMulai(found.waktu_mulai_kuliah);
                    if (found.waktu_selesai_kuliah) setWaktuSelesai(found.waktu_selesai_kuliah);
                    setKeterangan(found.ruang ? `Ruang ${found.ruang}` : '');
                  }
                }}
                className="w-full px-4 py-2.5 rounded-2xl border border-violet-200 bg-violet-50/30 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-violet-400"
              >
                <option value={0}>-- Pilih Mata Kuliah --</option>
                {localMkList.map((mk) => (
                  <option key={mk.mata_kuliah_id} value={mk.mata_kuliah_id}>
                    {mk.kode_mata_kuliah} — {mk.nama_mata_kuliah}
                    {mk.hari ? ` (${mk.hari}, ${mk.waktu_mulai_kuliah}–${mk.waktu_selesai_kuliah})` : ''}
                  </option>
                ))}
              </select>

              {selectedCourse && (selectedCourse.hari || selectedCourse.dosen_pengampu || selectedCourse.pj_mata_kuliah) && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-violet-50 via-sky-50 to-emerald-50 border border-violet-200/80 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-1">
                    <p>
                      🗓️ <strong className="text-violet-950">{selectedCourse.hari}</strong>
                      {selectedCourse.waktu_mulai_kuliah &&
                        ` · ⏰ ${selectedCourse.waktu_mulai_kuliah}–${selectedCourse.waktu_selesai_kuliah} WIB`}
                      {selectedCourse.ruang && ` · 🏫 Ruang ${selectedCourse.ruang}`}
                    </p>
                    <p>
                      {selectedCourse.dosen_pengampu && `👩‍🏫 Dosen: ${selectedCourse.dosen_pengampu}`}
                      {selectedCourse.dosen_pengampu && selectedCourse.pj_mata_kuliah && ' · '}
                      {selectedCourse.pj_mata_kuliah && `⭐ PJ MK: ${selectedCourse.pj_mata_kuliah}`}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Kelompok */}
        <div className="border-t border-pink-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <label className="text-sm font-bold text-sky-950">👥 Kelompok Presentasi</label>
            {!isEditing && (
              <div className="flex items-center gap-1 p-1 bg-sky-50 border border-sky-200 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setGroupMode('existing')}
                  disabled={groupsForCourse.length === 0}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors disabled:opacity-40 ${
                    groupMode === 'existing' ? 'bg-sky-600 text-white shadow-xs' : 'text-sky-900'
                  }`}
                >
                  Pilih Kelompok Ada
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGroupMode('new');
                    setSelectedMemberIds([]);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors ${
                    groupMode === 'new' ? 'bg-pink-500 text-white shadow-xs' : 'text-slate-700'
                  }`}
                >
                  Buat Kelompok Baru
                </button>
              </div>
            )}
          </div>

          {groupMode === 'existing' ? (
            <select
              value={kelompokId}
              onChange={(e) => handleSelectExistingGroup(Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-2xl border border-sky-200 bg-sky-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
              <option value={0}>-- Pilih Kelompok --</option>
              {groupsForCourse.map((g) => (
                <option key={g.kelompok_id} value={g.kelompok_id}>
                  {g.nama_kelompok} ({g.anggota.length} anggota)
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={newKelompokName}
              onChange={(e) => setNewKelompokName(e.target.value)}
              placeholder="Contoh: Kelompok 1 atau Kelompok 4"
              className="w-full px-4 py-2.5 rounded-2xl border border-pink-200 bg-pink-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
          )}
        </div>

        {/* Anggota Kelompok */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <label className="text-sm font-bold text-emerald-950">
              🎓 Anggota Kelompok ({selectedMemberIds.length} dipilih)
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Cari nama/NIM..."
                className="pl-8 pr-3 py-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/30 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
          </div>

          <div className="border border-emerald-200 rounded-2xl max-h-56 overflow-y-auto divide-y divide-emerald-100 bg-white">
            {filteredStudents.map((m) => {
              const checked = selectedMemberIds.includes(m.mahasiswa_id);
              return (
                <label
                  key={m.mahasiswa_id}
                  className={`flex items-center justify-between px-4 py-2.5 text-sm cursor-pointer transition-colors ${
                    checked ? 'bg-emerald-50/90' : 'hover:bg-sky-50/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 ${
                        checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMember(m.mahasiswa_id)}
                      className="sr-only"
                    />
                    <span className="font-semibold text-slate-900">{m.nama}</span>
                  </div>
                  <span className="text-xs text-slate-600 font-mono-tabular">
                    {m.nim} · {m.kelas}
                  </span>
                </label>
              );
            })}
          </div>
          <p className="text-xs text-slate-600 mt-2">
            ⭐ Mahasiswa yang terpilih akan otomatis melihat jadwal ini di dashboard pribadi dan menerima pengingat.
          </p>
        </div>

        {/* Materi / Topik */}
        <div className="border-t border-pink-100 pt-5">
          <label className="block text-sm font-bold text-slate-900 mb-1.5">📝 Materi atau Topik Presentasi</label>
          <input
            type="text"
            required
            value={materi}
            onChange={(e) => setMateri(e.target.value)}
            placeholder="Contoh: Implementasi Basis Data Relasional SQL"
            className="w-full px-4 py-2.5 rounded-2xl border border-pink-200 bg-pink-50/20 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
          />
        </div>

        {/* Tanggal & Waktu */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-bold text-slate-900 mb-1.5">🗓️ Tanggal</label>
            <input
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-sky-200 bg-sky-50/25 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-900 mb-1.5">⏰ Waktu Mulai</label>
            <input
              type="time"
              required
              value={waktuMulai}
              onChange={(e) => setWaktuMulai(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-amber-200 bg-amber-50/25 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-900 mb-1.5">⏰ Waktu Selesai</label>
            <input
              type="time"
              required
              value={waktuSelesai}
              onChange={(e) => setWaktuSelesai(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-amber-200 bg-amber-50/25 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
        </div>

        {/* Keterangan & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-bold text-slate-900 mb-1.5">
              🏫 Keterangan / Ruangan & Urutan Presentasi
            </label>
            <input
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Ruang N 302 · Urutan ke-2"
              className="w-full px-4 py-2.5 rounded-2xl border border-violet-200 bg-violet-50/25 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-900 mb-1.5">⭐ Status Presentasi</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PresentationStatus)}
              className="w-full px-4 py-2.5 rounded-2xl border border-violet-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
            >
              <option value="Belum">Belum (Merah)</option>
              <option value="Selesai">Selesai (Hijau)</option>
            </select>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-4 border-t border-pink-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-2xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold hover:from-pink-600 hover:to-rose-600 shadow-sm shadow-pink-200 disabled:opacity-50 transition-all"
          >
            <Save className="w-4 h-4" />
            <span>{submitting ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan ✨' : 'Simpan Jadwal ✨'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
