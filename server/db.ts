import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbPath = path.resolve(process.cwd(), 'presenta.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function ensureMataKuliahColumns(): void {
  const cols = db.prepare('PRAGMA table_info(MATA_KULIAH)').all() as Array<{ name: string }>;
  const existing = new Set(cols.map((c) => c.name));
  const additions: Array<[string, string]> = [
    ['hari', "TEXT NOT NULL DEFAULT ''"],
    ['jam_ke', "TEXT NOT NULL DEFAULT ''"],
    ['waktu_mulai_kuliah', "TEXT NOT NULL DEFAULT ''"],
    ['waktu_selesai_kuliah', "TEXT NOT NULL DEFAULT ''"],
    ['ruang', "TEXT NOT NULL DEFAULT ''"],
    ['dosen_pengampu', "TEXT NOT NULL DEFAULT ''"],
    ['pj_mata_kuliah', "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [colName, colDef] of additions) {
    if (!existing.has(colName)) {
      db.exec(`ALTER TABLE MATA_KULIAH ADD COLUMN ${colName} ${colDef};`);
    }
  }
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS USERS (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK(role IN ('admin', 'mahasiswa')),
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS MAHASISWA (
      mahasiswa_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE REFERENCES USERS(user_id) ON DELETE CASCADE,
      nim TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS MATA_KULIAH (
      mata_kuliah_id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_mata_kuliah TEXT NOT NULL,
      kode_mata_kuliah TEXT NOT NULL UNIQUE,
      hari TEXT NOT NULL DEFAULT '',
      jam_ke TEXT NOT NULL DEFAULT '',
      waktu_mulai_kuliah TEXT NOT NULL DEFAULT '',
      waktu_selesai_kuliah TEXT NOT NULL DEFAULT '',
      ruang TEXT NOT NULL DEFAULT '',
      dosen_pengampu TEXT NOT NULL DEFAULT '',
      pj_mata_kuliah TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS KELOMPOK (
      kelompok_id INTEGER PRIMARY KEY AUTOINCREMENT,
      mata_kuliah_id INTEGER NOT NULL REFERENCES MATA_KULIAH(mata_kuliah_id) ON DELETE CASCADE,
      nama_kelompok TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ANGGOTA_KELOMPOK (
      anggota_id INTEGER PRIMARY KEY AUTOINCREMENT,
      kelompok_id INTEGER NOT NULL REFERENCES KELOMPOK(kelompok_id) ON DELETE CASCADE,
      mahasiswa_id INTEGER NOT NULL REFERENCES MAHASISWA(mahasiswa_id) ON DELETE CASCADE,
      UNIQUE(kelompok_id, mahasiswa_id)
    );

    CREATE TABLE IF NOT EXISTS JADWAL_PRESENTASI (
      jadwal_id INTEGER PRIMARY KEY AUTOINCREMENT,
      kelompok_id INTEGER NOT NULL REFERENCES KELOMPOK(kelompok_id) ON DELETE CASCADE,
      materi TEXT NOT NULL,
      tanggal TEXT NOT NULL,
      waktu_mulai TEXT NOT NULL,
      waktu_selesai TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Belum' CHECK(status IN ('Belum', 'Selesai')),
      keterangan TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS NOTIFIKASI (
      notifikasi_id INTEGER PRIMARY KEY AUTOINCREMENT,
      mahasiswa_id INTEGER NOT NULL REFERENCES MAHASISWA(mahasiswa_id) ON DELETE CASCADE,
      jadwal_id INTEGER NOT NULL REFERENCES JADWAL_PRESENTASI(jadwal_id) ON DELETE CASCADE,
      waktu_kirim TEXT NOT NULL,
      jenis_pengingat TEXT NOT NULL,
      status_kirim TEXT NOT NULL DEFAULT 'Terjadwal' CHECK(status_kirim IN ('Terjadwal', 'Terkirim', 'Dibaca', 'Dibatalkan'))
    );
  `);

  ensureMataKuliahColumns();

  // Ensure admin user exists
  const adminUser = db.prepare("SELECT * FROM USERS WHERE username = 'sekretaris' AND role = 'admin'").get() as
    | { user_id: number; password_hash: string }
    | undefined;

  const envAdminPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (!adminUser) {
    const initialHash = envAdminPass ? hashPassword(envAdminPass) : '';
    db.prepare("INSERT INTO USERS (username, password_hash, role, is_active) VALUES ('sekretaris', ?, 'admin', 1)").run(
      initialHash
    );
  } else if (envAdminPass) {
    db.prepare('UPDATE USERS SET password_hash = ? WHERE user_id = ?').run(
      hashPassword(envAdminPass),
      adminUser.user_id
    );
  }

  // Upgrade if old placeholder seed ('Ahmad Fauzi') is present
  const oldPlaceholder = db
    .prepare("SELECT mahasiswa_id FROM MAHASISWA WHERE nim = '2530109001' AND nama = 'Ahmad Fauzi'")
    .get();
  if (oldPlaceholder) {
    db.exec(`
      DELETE FROM NOTIFIKASI;
      DELETE FROM JADWAL_PRESENTASI;
      DELETE FROM ANGGOTA_KELOMPOK;
      DELETE FROM KELOMPOK;
      DELETE FROM MATA_KULIAH;
      DELETE FROM MAHASISWA;
      DELETE FROM USERS WHERE role = 'mahasiswa';
    `);
  }

  const studentCount = db.prepare('SELECT COUNT(*) as cnt FROM MAHASISWA').get() as { cnt: number };
  if (studentCount.cnt === 0) {
    seedMpi3aClassData();
  }

  // Ensure canonical spelling across absen, PJ MK, and student records
  db.prepare("UPDATE MAHASISWA SET nama = 'Awwalludin Annafi' WHERE nim = '2530109013' AND nama != 'Awwalludin Annafi'").run();
  db.prepare("UPDATE MAHASISWA SET nama = 'Ade Sari Rahmayanti' WHERE nim = '2530109020' AND nama != 'Ade Sari Rahmayanti'").run();
  db.prepare("UPDATE MATA_KULIAH SET pj_mata_kuliah = replace(pj_mata_kuliah, 'Awwaludin Annafi', 'Awwalludin Annafi') WHERE pj_mata_kuliah LIKE '%Awwaludin Annafi%'").run();
  db.prepare("UPDATE MATA_KULIAH SET pj_mata_kuliah = replace(pj_mata_kuliah, 'Adesari Rahmayanti', 'Ade Sari Rahmayanti') WHERE pj_mata_kuliah LIKE '%Adesari Rahmayanti%'").run();
}

function seedMpi3aClassData(): void {
  // Daftar 20 Mahasiswa Kelas MPI 3A sesuai Absen Resmi
  const students = [
    { nim: '2530109001', nama: 'Rosalinda', kelas: 'MPI 3A' },
    { nim: '2530109002', nama: 'Aulia Aqilatunnida', kelas: 'MPI 3A' },
    { nim: '2530109003', nama: 'Fitra Nurida', kelas: 'MPI 3A' },
    { nim: '2530109004', nama: 'Anisa Nurhadmiyah', kelas: 'MPI 3A' },
    { nim: '2530109005', nama: 'Sri Sulastri', kelas: 'MPI 3A' },
    { nim: '2530109006', nama: 'Reynaldi Ardiansah', kelas: 'MPI 3A' },
    { nim: '2530109007', nama: 'Siti Nurfaizah', kelas: 'MPI 3A' },
    { nim: '2530109008', nama: 'Acep Hilman', kelas: 'MPI 3A' },
    { nim: '2530109009', nama: 'Afifah', kelas: 'MPI 3A' },
    { nim: '2530109010', nama: 'Alvita Yulistin', kelas: 'MPI 3A' },
    { nim: '2530109011', nama: 'Dwi Vebrianti', kelas: 'MPI 3A' },
    { nim: '2530109012', nama: 'Nur Putri Yeni', kelas: 'MPI 3A' },
    { nim: '2530109013', nama: 'Awwalludin Annafi', kelas: 'MPI 3A' },
    { nim: '2530109014', nama: 'Mukamad Apid', kelas: 'MPI 3A' },
    { nim: '2530109015', nama: 'Rifqotul Vida', kelas: 'MPI 3A' },
    { nim: '2530109016', nama: 'Septi Anggraeni', kelas: 'MPI 3A' },
    { nim: '2530109017', nama: 'Seli Ramdani', kelas: 'MPI 3A' },
    { nim: '2530109018', nama: 'Sauqi Lutfi Mustofa', kelas: 'MPI 3A' },
    { nim: '2530109019', nama: 'Eidelweis Habiba', kelas: 'MPI 3A' },
    { nim: '2530109020', nama: 'Ade Sari Rahmayanti', kelas: 'MPI 3A' },
  ];

  const insertUser = db.prepare("INSERT INTO USERS (username, password_hash, role, is_active) VALUES (?, '', 'mahasiswa', 1)");
  const insertMhs = db.prepare('INSERT INTO MAHASISWA (user_id, nim, nama, kelas) VALUES (?, ?, ?, ?)');

  const mhsIds: Record<string, number> = {};
  for (const s of students) {
    const uRes = insertUser.run(s.nim);
    const mRes = insertMhs.run(Number(uRes.lastInsertRowid), s.nim, s.nama, s.kelas);
    mhsIds[s.nim] = Number(mRes.lastInsertRowid);
  }

  // Jadwal Kuliah Manajemen Pendidikan Islam (A) Semester 3 Tahun 2026 (11 Mata Kuliah)
  const courses = [
    {
      kode: 'MPD301',
      nama: 'Manajemen Peserta Didik',
      hari: 'Senin',
      jam_ke: '3 - 4',
      mulai: '09:10',
      selesai: '10:50',
      ruang: 'G 103',
      dosen: 'Dra. Hj. Mukhlisoh, M.M.Pd',
      pj: 'Awwalludin Annafi, Rifqotul Vida',
    },
    {
      kode: 'PRM302',
      nama: 'Public Relation Management',
      hari: 'Senin',
      jam_ke: '5 - 6',
      mulai: '10:50',
      selesai: '12:30',
      ruang: 'G 102',
      dosen: 'Wahyono, M.Pd.I',
      pj: 'Alvita Yulistin, Dwi Vebrianti',
    },
    {
      kode: 'KSM303',
      nama: 'Kapita Selekta Manajemen Pendidikan Islam',
      hari: 'Senin',
      jam_ke: '7 - 9',
      mulai: '13:00',
      selesai: '15:30',
      ruang: 'G 104',
      dosen: 'Dr. H. Aguslani, M.Ag',
      pj: 'Acep Hilman, Fitra Nurida',
    },
    {
      kode: 'PPD304',
      nama: 'Perbandingan Pendidikan',
      hari: 'Selasa',
      jam_ke: '1 - 2',
      mulai: '07:30',
      selesai: '09:10',
      ruang: 'G 102',
      dosen: 'Prof. Dr. H. Farihin, M.Pd',
      pj: 'Siti Nurfaizah, Alvita Yulistin, Aulia Aqilatunnida',
    },
    {
      kode: 'AKM305',
      nama: 'Aplikasi Komputer Manajemen',
      hari: 'Selasa',
      jam_ke: '5 - 6',
      mulai: '10:50',
      selesai: '12:30',
      ruang: 'N 302',
      dosen: 'Kukuh Rohman Hidayat, M.Pd.',
      pj: 'Sri Sulastri, Acep Hilman, Afifah',
    },
    {
      kode: 'CRS306',
      nama: 'Cirebon Studies',
      hari: 'Selasa',
      jam_ke: '7 - 8',
      mulai: '13:00',
      selesai: '14:40',
      ruang: 'G 104',
      dosen: 'Ahmad Amin Mubarok, M.Pd.I',
      pj: 'Nur Putri Yeni, Sri Sulastri',
    },
    {
      kode: 'PSM307',
      nama: 'Psikologi Manajemen',
      hari: 'Selasa',
      jam_ke: '9 - 10',
      mulai: '14:40',
      selesai: '16:20',
      ruang: 'G 103',
      dosen: 'Dr. Nida Nurjunaedah, M.A',
      pj: 'Septi Anggraeni, Siti Nurfaizah',
    },
    {
      kode: 'PIB308',
      nama: 'Praktik Ibadah 1',
      hari: 'Rabu',
      jam_ke: '5 - 6',
      mulai: '10:50',
      selesai: '12:30',
      ruang: "Ma'had Jadid",
      dosen: 'Dr. Muhsin Riadi, M.A',
      pj: 'Aulia Aqilatunnida, Ade Sari Rahmayanti',
    },
    {
      kode: 'SDM309',
      nama: 'Manajemen SDM dalam Organisasi Pendidikan',
      hari: 'Rabu',
      jam_ke: '7 - 8',
      mulai: '13:00',
      selesai: '14:40',
      ruang: 'N 201',
      dosen: 'Dra. Hj. Ida Nurqosim, M.Pd',
      pj: 'Dwi Vebrianti, Nur Putri Yeni',
    },
    {
      kode: 'TAM310',
      nama: 'Tafsir Ayat 2 Manajemen',
      hari: 'Kamis',
      jam_ke: '1 - 2',
      mulai: '07:30',
      selesai: '09:10',
      ruang: 'N 303',
      dosen: 'Nursalim, M.Pd.I',
      pj: 'Ade Sari Rahmayanti, Awwalludin Annafi',
    },
    {
      kode: 'KDP311',
      nama: 'Kepemimpinan Dalam Pendidikan',
      hari: 'Kamis',
      jam_ke: '5 - 6',
      mulai: '10:50',
      selesai: '12:30',
      ruang: 'G 102',
      dosen: 'Dr. H. Saifuddin, M.Ag',
      pj: 'Rifqotul Vida, Fitra Nurida, Septi Anggraeni',
    },
  ];

  const insertMk = db.prepare(`
    INSERT INTO MATA_KULIAH (
      nama_mata_kuliah, kode_mata_kuliah, hari, jam_ke,
      waktu_mulai_kuliah, waktu_selesai_kuliah, ruang, dosen_pengampu, pj_mata_kuliah
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const mkIds: Record<string, number> = {};
  for (const c of courses) {
    const res = insertMk.run(c.nama, c.kode, c.hari, c.jam_ke, c.mulai, c.selesai, c.ruang, c.dosen, c.pj);
    mkIds[c.kode] = Number(res.lastInsertRowid);
  }

  // Kelompok & Anggota Kelompok Contoh untuk Kelas MPI 3A
  const insertKelompok = db.prepare('INSERT INTO KELOMPOK (mata_kuliah_id, nama_kelompok) VALUES (?, ?)');
  const insertAnggota = db.prepare('INSERT INTO ANGGOTA_KELOMPOK (kelompok_id, mahasiswa_id) VALUES (?, ?)');

  const kAkm1 = Number(insertKelompok.run(mkIds['AKM305'], 'Kelompok 1').lastInsertRowid);
  const kAkm2 = Number(insertKelompok.run(mkIds['AKM305'], 'Kelompok 2').lastInsertRowid);
  const kCrs1 = Number(insertKelompok.run(mkIds['CRS306'], 'Kelompok 1').lastInsertRowid);
  const kSdm1 = Number(insertKelompok.run(mkIds['SDM309'], 'Kelompok 1').lastInsertRowid);
  const kKdp1 = Number(insertKelompok.run(mkIds['KDP311'], 'Kelompok 1').lastInsertRowid);
  const kMpd1 = Number(insertKelompok.run(mkIds['MPD301'], 'Kelompok 1').lastInsertRowid);

  // Anggota AKM305 Kelompok 1
  for (const nim of ['2530109012', '2530109005', '2530109008', '2530109009']) {
    insertAnggota.run(kAkm1, mhsIds[nim]);
  }
  // Anggota AKM305 Kelompok 2
  for (const nim of ['2530109001', '2530109002', '2530109003', '2530109004']) {
    insertAnggota.run(kAkm2, mhsIds[nim]);
  }
  // Anggota CRS306 Kelompok 1
  for (const nim of ['2530109012', '2530109005', '2530109010', '2530109011']) {
    insertAnggota.run(kCrs1, mhsIds[nim]);
  }
  // Anggota SDM309 Kelompok 1
  for (const nim of ['2530109011', '2530109012', '2530109013', '2530109014']) {
    insertAnggota.run(kSdm1, mhsIds[nim]);
  }
  // Anggota KDP311 Kelompok 1
  for (const nim of ['2530109015', '2530109016', '2530109017', '2530109018']) {
    insertAnggota.run(kKdp1, mhsIds[nim]);
  }
  // Anggota MPD301 Kelompok 1
  for (const nim of ['2530109006', '2530109007', '2530109019', '2530109020']) {
    insertAnggota.run(kMpd1, mhsIds[nim]);
  }

  const insertJadwal = db.prepare(`
    INSERT INTO JADWAL_PRESENTASI (kelompok_id, materi, tanggal, waktu_mulai, waktu_selesai, status, keterangan)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const j1 = Number(
    insertJadwal.run(
      kAkm1,
      'Perancangan PRD & ERD Aplikasi PRESENTA',
      '2026-12-15',
      '10:50',
      '12:30',
      'Selesai',
      'Ruang N 302 · Urutan ke-1 · Telah dipresentasikan'
    ).lastInsertRowid
  );
  const j2 = Number(
    insertJadwal.run(
      kAkm2,
      'Pengolahan Basis Data Akademik Mahasiswa',
      '2026-12-22',
      '10:50',
      '12:30',
      'Belum',
      'Ruang N 302 · Urutan ke-2 · Data dari PJ MK (Sri Sulastri)'
    ).lastInsertRowid
  );
  const j3 = Number(
    insertJadwal.run(
      kCrs1,
      'Sejarah & Perkembangan Pendidikan Islam di Cirebon',
      '2026-12-22',
      '13:00',
      '14:40',
      'Belum',
      'Ruang G 104 · Urutan ke-1 · Siapkan makalah & salindia'
    ).lastInsertRowid
  );
  const j4 = Number(
    insertJadwal.run(
      kSdm1,
      'Perencanaan dan Rekrutmen Tenaga Pendidik',
      '2026-12-23',
      '13:00',
      '14:40',
      'Belum',
      'Ruang N 201 · Urutan ke-1 · Konfirmasi PJ MK (Dwi Vebrianti)'
    ).lastInsertRowid
  );
  const j5 = Number(
    insertJadwal.run(
      kKdp1,
      'Gaya Kepemimpinan Transformasional Kepala Madrasah',
      '2026-12-24',
      '10:50',
      '12:30',
      'Belum',
      'Ruang G 102 · Urutan ke-1 · Data dari PJ MK (Rifqotul Vida)'
    ).lastInsertRowid
  );
  const j6 = Number(
    insertJadwal.run(
      kMpd1,
      'Sistem Penerimaan dan Pembinaan Peserta Didik Baru',
      '2026-12-14',
      '09:10',
      '10:50',
      'Selesai',
      'Ruang G 103 · Urutan ke-1 · Selesai tepat waktu'
    ).lastInsertRowid
  );

  for (const jId of [j1, j2, j3, j4, j5, j6]) {
    syncNotificationsForJadwal(jId);
  }
}

export function computeReminderTimestamp(tanggal: string, waktuMulai: string, minutesBefore: number): string {
  const isoLocal = `${tanggal}T${waktuMulai}:00`;
  const targetMs = new Date(isoLocal).getTime();
  if (Number.isNaN(targetMs)) {
    return new Date().toISOString();
  }
  return new Date(targetMs - minutesBefore * 60 * 1000).toISOString();
}

export function syncNotificationsForJadwal(
  jadwalId: number,
  offsets: Array<{ label: string; minutesBefore: number }> = [
    { label: '1 Hari Sebelum', minutesBefore: 24 * 60 },
    { label: '1 Jam Sebelum', minutesBefore: 60 },
  ]
): void {
  const jadwal = db
    .prepare('SELECT jadwal_id, kelompok_id, tanggal, waktu_mulai, status FROM JADWAL_PRESENTASI WHERE jadwal_id = ?')
    .get(jadwalId) as
    | { jadwal_id: number; kelompok_id: number; tanggal: string; waktu_mulai: string; status: string }
    | undefined;

  if (!jadwal) return;

  db.prepare("DELETE FROM NOTIFIKASI WHERE jadwal_id = ? AND status_kirim = 'Terjadwal'").run(jadwalId);

  if (jadwal.status === 'Selesai') {
    db.prepare("UPDATE NOTIFIKASI SET status_kirim = 'Dibatalkan' WHERE jadwal_id = ? AND status_kirim = 'Terjadwal'").run(
      jadwalId
    );
    return;
  }

  const members = db
    .prepare('SELECT mahasiswa_id FROM ANGGOTA_KELOMPOK WHERE kelompok_id = ?')
    .all(jadwal.kelompok_id) as Array<{ mahasiswa_id: number }>;

  const insertNotif = db.prepare(`
    INSERT INTO NOTIFIKASI (mahasiswa_id, jadwal_id, waktu_kirim, jenis_pengingat, status_kirim)
    VALUES (?, ?, ?, ?, 'Terjadwal')
  `);

  for (const m of members) {
    for (const off of offsets) {
      const waktuKirim = computeReminderTimestamp(jadwal.tanggal, jadwal.waktu_mulai, off.minutesBefore);
      insertNotif.run(m.mahasiswa_id, jadwal.jadwal_id, waktuKirim, off.label);
    }
  }
}

export function syncStudentReminderSettings(
  mahasiswaId: number,
  offsets: Array<{ label: string; minutesBefore: number }>
): void {
  db.prepare("DELETE FROM NOTIFIKASI WHERE mahasiswa_id = ? AND status_kirim = 'Terjadwal'").run(mahasiswaId);

  const jadwals = db
    .prepare(`
      SELECT jp.jadwal_id, jp.tanggal, jp.waktu_mulai
      FROM JADWAL_PRESENTASI jp
      JOIN ANGGOTA_KELOMPOK ak ON ak.kelompok_id = jp.kelompok_id
      WHERE ak.mahasiswa_id = ? AND jp.status = 'Belum'
    `)
    .all(mahasiswaId) as Array<{ jadwal_id: number; tanggal: string; waktu_mulai: string }>;

  const insertNotif = db.prepare(`
    INSERT INTO NOTIFIKASI (mahasiswa_id, jadwal_id, waktu_kirim, jenis_pengingat, status_kirim)
    VALUES (?, ?, ?, ?, 'Terjadwal')
  `);

  for (const j of jadwals) {
    for (const off of offsets) {
      const waktuKirim = computeReminderTimestamp(j.tanggal, j.waktu_mulai, off.minutesBefore);
      insertNotif.run(mahasiswaId, j.jadwal_id, waktuKirim, off.label);
    }
  }
}
