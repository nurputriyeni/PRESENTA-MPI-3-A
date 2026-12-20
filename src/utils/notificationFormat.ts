import type { NotifikasiItem } from '../types';
import { formatTanggalIndonesia } from './format';

export function getNotifTitle(n: NotifikasiItem): string {
  if (n.judul && n.judul.trim()) return n.judul.trim();
  const lower = (n.jenis_pengingat || '').toLowerCase();
  if (lower.includes('hari h') || lower.includes('dimulai')) {
    return 'Presentasi Dimulai Sekarang';
  }
  if (lower.includes('h-1') || lower.includes('1 hari') || lower.includes('besok')) {
    return 'Pengingat Presentasi Besok';
  }
  return `Pengingat Presentasi (${n.jenis_pengingat})`;
}

export function getNotifBody(n: NotifikasiItem): string {
  if (n.pesan && n.pesan.trim()) return n.pesan.trim();
  const hari = formatTanggalIndonesia(n.tanggal).split(',')[0] || '';
  const ruang = n.ruang ? (n.ruang.toLowerCase().startsWith('ruang') ? n.ruang : `Ruang ${n.ruang}`) : '';
  const anggota = n.anggota_ringkas || n.nama_mahasiswa || '';
  const parts = [
    `${n.nama_kelompok} - ${n.nama_mata_kuliah}`,
    `${hari} ${n.waktu_mulai}-${n.waktu_selesai}`.trim(),
    ruang,
    anggota ? `Anggota: ${anggota}` : '',
  ].filter(Boolean);
  return parts.join(', ');
}

export function isNotifUnread(n: NotifikasiItem): boolean {
  return n.status_kirim === 'Terkirim';
}

export function getNotifStatusLabel(n: NotifikasiItem): {
  label: string;
  badgeClass: string;
} {
  if (n.status_kirim === 'Terkirim') {
    return {
      label: 'Belum Dibaca',
      badgeClass: 'text-rose-800 bg-rose-100 border-rose-200',
    };
  }
  if (n.status_kirim === 'Dibaca') {
    return {
      label: 'Sudah Dibaca',
      badgeClass: 'text-emerald-800 bg-emerald-100 border-emerald-200',
    };
  }
  if (n.status_kirim === 'Dibatalkan') {
    return {
      label: 'Dibatalkan',
      badgeClass: 'text-slate-600 bg-slate-100 border-slate-200',
    };
  }
  return {
    label: 'Terjadwal',
    badgeClass: 'text-sky-800 bg-sky-100 border-sky-200',
  };
}

export function getNotifKindEmoji(n: NotifikasiItem): string {
  const lower = `${n.jenis_pengingat} ${n.judul || ''}`.toLowerCase();
  if (lower.includes('hari h') || lower.includes('dimulai') || lower.includes('sekarang')) return '🔔';
  if (lower.includes('h-1') || lower.includes('besok') || lower.includes('1 hari')) return '⏰';
  return '📌';
}
