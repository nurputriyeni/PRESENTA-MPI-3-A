import type {
  AuthUser,
  BootstrapStatus,
  JadwalPresentasi,
  Kelompok,
  Mahasiswa,
  MataKuliah,
  NotifikasiItem,
  PresentationStatus,
} from './types';

let memoryToken = '';

export function setAuthToken(token: string) {
  memoryToken = token;
}

export function getAuthToken(): string {
  return memoryToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'PRESENTA-SPA');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    credentials: 'same-origin',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Terjadi kesalahan (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getBootstrapStatus: () => request<BootstrapStatus>('/api/auth/bootstrap-status'),

  setupAdmin: (password: string) =>
    request<{ token: string; user: AuthUser; mahasiswa: Mahasiswa | null }>('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  login: (username: string, password: string, expectedRole: 'admin' | 'mahasiswa') =>
    request<{ token: string; user: AuthUser; mahasiswa: Mahasiswa | null }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, expectedRole }),
    }),

  claimOrRegisterMahasiswa: (payload: { nim: string; nama?: string; kelas?: string; password: string }) =>
    request<{ token: string; user: AuthUser; mahasiswa: Mahasiswa }>('/api/auth/mahasiswa-claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getMe: () => request<{ user: AuthUser; mahasiswa: Mahasiswa | null }>('/api/auth/me'),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; user: AuthUser }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  resetMahasiswaPassword: (mahasiswaId: number) =>
    request<{ ok: boolean; mahasiswa_id: number; nama: string; nim: string }>(
      `/api/mahasiswa/${mahasiswaId}/reset-password`,
      { method: 'POST' }
    ),

  getMahasiswa: (q?: string) =>
    request<Mahasiswa[]>(`/api/mahasiswa${q ? `?q=${encodeURIComponent(q)}` : ''}`),

  createMahasiswa: (payload: { nim: string; nama: string; kelas: string; password?: string }) =>
    request<Mahasiswa>('/api/mahasiswa', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteMahasiswa: (id: number) =>
    request<{ ok: boolean }>(`/api/mahasiswa/${id}`, { method: 'DELETE' }),

  getMataKuliah: () => request<MataKuliah[]>('/api/mata-kuliah'),

  createMataKuliah: (payload: {
    nama_mata_kuliah: string;
    kode_mata_kuliah: string;
    hari?: string;
    jam_ke?: string;
    waktu_mulai_kuliah?: string;
    waktu_selesai_kuliah?: string;
    ruang?: string;
    dosen_pengampu?: string;
    pj_mata_kuliah?: string;
  }) =>
    request<MataKuliah>('/api/mata-kuliah', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMataKuliah: (
    id: number,
    payload: {
      nama_mata_kuliah: string;
      kode_mata_kuliah: string;
      hari?: string;
      jam_ke?: string;
      waktu_mulai_kuliah?: string;
      waktu_selesai_kuliah?: string;
      ruang?: string;
      dosen_pengampu?: string;
      pj_mata_kuliah?: string;
    }
  ) =>
    request<MataKuliah>(`/api/mata-kuliah/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteMataKuliah: (id: number) =>
    request<{ ok: boolean }>(`/api/mata-kuliah/${id}`, { method: 'DELETE' }),

  getKelompok: () => request<Kelompok[]>('/api/kelompok'),

  createKelompok: (payload: { mata_kuliah_id: number; nama_kelompok: string; anggota_ids: number[] }) =>
    request<Kelompok>('/api/kelompok', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateKelompok: (id: number, payload: { mata_kuliah_id: number; nama_kelompok: string; anggota_ids: number[] }) =>
    request<{ ok: boolean }>(`/api/kelompok/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteKelompok: (id: number) =>
    request<{ ok: boolean }>(`/api/kelompok/${id}`, { method: 'DELETE' }),

  getJadwal: (params?: { mahasiswa_id?: number; mata_kuliah_id?: number; status?: string; search?: string }) => {
    const sp = new URLSearchParams();
    if (params?.mahasiswa_id) sp.set('mahasiswa_id', String(params.mahasiswa_id));
    if (params?.mata_kuliah_id) sp.set('mata_kuliah_id', String(params.mata_kuliah_id));
    if (params?.status) sp.set('status', params.status);
    if (params?.search) sp.set('search', params.search);
    const qs = sp.toString();
    return request<JadwalPresentasi[]>(`/api/jadwal${qs ? `?${qs}` : ''}`);
  },

  getJadwalDetail: (id: number) => request<JadwalPresentasi>(`/api/jadwal/${id}`),

  createJadwal: (payload: {
    kelompok_id?: number;
    mata_kuliah_id?: number;
    nama_kelompok?: string;
    anggota_ids?: number[];
    materi: string;
    tanggal: string;
    waktu_mulai: string;
    waktu_selesai: string;
    status: PresentationStatus;
    keterangan: string;
  }) =>
    request<JadwalPresentasi>('/api/jadwal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateJadwal: (
    id: number,
    payload: {
      kelompok_id?: number;
      anggota_ids?: number[];
      materi: string;
      tanggal: string;
      waktu_mulai: string;
      waktu_selesai: string;
      status: PresentationStatus;
      keterangan: string;
    }
  ) =>
    request<JadwalPresentasi>(`/api/jadwal/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateJadwalStatus: (id: number, status: PresentationStatus) =>
    request<{ ok: boolean; jadwal_id: number; status: PresentationStatus }>(`/api/jadwal/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteJadwal: (id: number) =>
    request<{ ok: boolean }>(`/api/jadwal/${id}`, { method: 'DELETE' }),

  getNotifikasi: (mahasiswaId?: number) =>
    request<NotifikasiItem[]>(
      `/api/notifikasi${mahasiswaId ? `?mahasiswa_id=${encodeURIComponent(String(mahasiswaId))}` : ''}`
    ),

  saveReminderSettings: (offsets: Array<{ label: string; minutesBefore: number }>) =>
    request<{ ok: boolean; count: number }>('/api/notifikasi/pengaturan', {
      method: 'POST',
      body: JSON.stringify({ offsets }),
    }),

  checkDueNotifications: () =>
    request<{
      due: Array<{
        notifikasi_id: number;
        jadwal_id: number;
        waktu_kirim: string;
        jenis_pengingat: string;
        judul?: string;
        pesan?: string;
        ruang?: string;
        anggota_ringkas?: string;
        materi: string;
        tanggal: string;
        waktu_mulai: string;
        waktu_selesai: string;
        nama_kelompok: string;
        nama_mata_kuliah: string;
      }>;
    }>('/api/notifikasi/cek-jatuh-tempo', { method: 'POST' }),

  markAllNotificationsRead: () =>
    request<{ ok: boolean; updated: number }>('/api/notifikasi/tandai-semua-dibaca', {
      method: 'POST',
    }),

  updateNotifikasiStatus: (id: number, status_kirim: 'Terkirim' | 'Dibaca') =>
    request<{ ok: boolean }>(`/api/notifikasi/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status_kirim }),
    }),
};
