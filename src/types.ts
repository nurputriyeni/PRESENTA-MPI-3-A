export type UserRole = 'admin' | 'mahasiswa';

export interface AuthUser {
  user_id: number;
  username: string;
  role: UserRole;
  mahasiswa_id: number | null;
  password_is_default?: number;
}

export interface Mahasiswa {
  mahasiswa_id: number;
  nim: string;
  nama: string;
  kelas: string;
  has_password?: number;
  password_is_default?: number;
}

export interface MataKuliah {
  mata_kuliah_id: number;
  nama_mata_kuliah: string;
  kode_mata_kuliah: string;
  hari: string;
  jam_ke: string;
  waktu_mulai_kuliah: string;
  waktu_selesai_kuliah: string;
  ruang: string;
  dosen_pengampu: string;
  pj_mata_kuliah: string;
}

export interface Kelompok {
  kelompok_id: number;
  mata_kuliah_id: number;
  nama_kelompok: string;
  nama_mata_kuliah: string;
  kode_mata_kuliah: string;
  anggota: Mahasiswa[];
}

export type PresentationStatus = 'Belum' | 'Selesai';

export interface JadwalPresentasi {
  jadwal_id: number;
  kelompok_id: number;
  materi: string;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  status: PresentationStatus;
  keterangan: string;
  nama_kelompok: string;
  mata_kuliah_id: number;
  nama_mata_kuliah: string;
  kode_mata_kuliah: string;
  anggota: Mahasiswa[];
}

export interface NotifikasiItem {
  notifikasi_id: number;
  mahasiswa_id: number;
  jadwal_id: number;
  waktu_kirim: string;
  jenis_pengingat: string;
  status_kirim: 'Terjadwal' | 'Terkirim' | 'Dibaca' | 'Dibatalkan';
  judul?: string;
  pesan?: string;
  ruang?: string;
  anggota_ringkas?: string;
  is_read_admin?: number;
  is_demo?: number;
  is_read?: boolean;
  jumlah_penerima?: number;
  nama_mahasiswa: string;
  nim: string;
  materi: string;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  status_presentasi: PresentationStatus;
  nama_kelompok: string;
  nama_mata_kuliah: string;
  kode_mata_kuliah: string;
}

export interface BootstrapStatus {
  adminConfigured: boolean;
  adminEnvOverride: boolean;
  studentsPreview: Mahasiswa[];
}
