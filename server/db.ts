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

export const MPI3A_STUDENTS = [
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
] as const;

export const MPI3A_COURSES = [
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
    dosen: 'Kukuh Rokhman Hidayat, M.Pd',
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
] as const;

function ensureUsersColumns(): void {
  const cols = db.prepare('PRAGMA table_info(USERS)').all() as Array<{ name: string }>;
  const existing = new Set(cols.map((c) => c.name));
  if (!existing.has('password_is_default')) {
    db.exec('ALTER TABLE USERS ADD COLUMN password_is_default INTEGER NOT NULL DEFAULT 1;');
    db.exec("UPDATE USERS SET password_is_default = 0 WHERE role = 'admin' AND password_hash != '';");
  }
}

function ensureInitialStudentPasswords(): void {
  const rows = db
    .prepare(`
      SELECT u.user_id, m.nim
      FROM MAHASISWA m
      JOIN USERS u ON u.user_id = m.user_id
      WHERE u.password_hash IS NULL OR u.password_hash = ''
    `)
    .all() as Array<{ user_id: number; nim: string }>;

  if (rows.length === 0) return;

  const updatePw = db.prepare('UPDATE USERS SET password_hash = ?, password_is_default = 1 WHERE user_id = ?');
  for (const row of rows) {
    updatePw.run(hashPassword(row.nim), row.user_id);
  }
}

function syncCanonicalMpi3aData(): void {
  const findMhs = db.prepare('SELECT mahasiswa_id, nama, kelas FROM MAHASISWA WHERE nim = ?');
  const updateMhs = db.prepare('UPDATE MAHASISWA SET nama = ?, kelas = ? WHERE mahasiswa_id = ?');
  const insertUser = db.prepare(
    "INSERT INTO USERS (username, password_hash, role, is_active, password_is_default) VALUES (?, ?, 'mahasiswa', 1, 1)"
  );
  const insertMhs = db.prepare('INSERT INTO MAHASISWA (user_id, nim, nama, kelas) VALUES (?, ?, ?, ?)');

  for (const s of MPI3A_STUDENTS) {
    const existing = findMhs.get(s.nim) as { mahasiswa_id: number; nama: string; kelas: string } | undefined;
    if (existing) {
      if (existing.nama !== s.nama || existing.kelas !== s.kelas) {
        updateMhs.run(s.nama, s.kelas, existing.mahasiswa_id);
      }
    } else {
      const existingUser = db
        .prepare('SELECT user_id FROM USERS WHERE lower(username) = lower(?)')
        .get(s.nim) as { user_id: number } | undefined;
      const userId = existingUser
        ? existingUser.user_id
        : Number(insertUser.run(s.nim, hashPassword(s.nim)).lastInsertRowid);
      insertMhs.run(userId, s.nim, s.nama, s.kelas);
    }
  }

  const findMk = db.prepare('SELECT mata_kuliah_id FROM MATA_KULIAH WHERE upper(kode_mata_kuliah) = upper(?)');
  const updateMk = db.prepare(`
    UPDATE MATA_KULIAH
    SET nama_mata_kuliah = ?, hari = ?, jam_ke = ?,
        waktu_mulai_kuliah = ?, waktu_selesai_kuliah = ?,
        ruang = ?, dosen_pengampu = ?, pj_mata_kuliah = ?
    WHERE mata_kuliah_id = ?
  `);
  const insertMk = db.prepare(`
    INSERT INTO MATA_KULIAH (
      nama_mata_kuliah, kode_mata_kuliah, hari, jam_ke,
      waktu_mulai_kuliah, waktu_selesai_kuliah, ruang, dosen_pengampu, pj_mata_kuliah
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const c of MPI3A_COURSES) {
    const existing = findMk.get(c.kode) as { mata_kuliah_id: number } | undefined;
    if (existing) {
      updateMk.run(c.nama, c.hari, c.jam_ke, c.mulai, c.selesai, c.ruang, c.dosen, c.pj, existing.mata_kuliah_id);
    } else {
      insertMk.run(c.nama, c.kode, c.hari, c.jam_ke, c.mulai, c.selesai, c.ruang, c.dosen, c.pj);
    }
  }
}

function ensureNotifikasiColumns(): void {
  const cols = db.prepare('PRAGMA table_info(NOTIFIKASI)').all() as Array<{ name: string }>;
  const existing = new Set(cols.map((c) => c.name));
  const additions: Array<[string, string]> = [
    ['judul', "TEXT NOT NULL DEFAULT ''"],
    ['pesan', "TEXT NOT NULL DEFAULT ''"],
    ['ruang', "TEXT NOT NULL DEFAULT ''"],
    ['anggota_ringkas', "TEXT NOT NULL DEFAULT ''"],
    ['is_read_admin', 'INTEGER NOT NULL DEFAULT 0'],
    ['is_demo', 'INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [col, def] of additions) {
    if (!existing.has(col)) {
      db.exec(`ALTER TABLE NOTIFIKASI ADD COLUMN ${col} ${def};`);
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
      is_active INTEGER NOT NULL DEFAULT 1,
      password_is_default INTEGER NOT NULL DEFAULT 1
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
      status_kirim TEXT NOT NULL DEFAULT 'Terjadwal' CHECK(status_kirim IN ('Terjadwal', 'Terkirim', 'Dibaca', 'Dibatalkan')),
      judul TEXT NOT NULL DEFAULT '',
      pesan TEXT NOT NULL DEFAULT '',
      ruang TEXT NOT NULL DEFAULT '',
      anggota_ringkas TEXT NOT NULL DEFAULT '',
      is_read_admin INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0
    );
  `);

  ensureUsersColumns();
  ensureMataKuliahColumns();
  ensureNotifikasiColumns();

  // Ensure admin user exists
  const adminUser = db.prepare("SELECT * FROM USERS WHERE username = 'sekretaris' AND role = 'admin'").get() as
    | { user_id: number; password_hash: string }
    | undefined;

  const envAdminPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (!adminUser) {
    const initialHash = envAdminPass ? hashPassword(envAdminPass) : '';
    db.prepare(
      "INSERT INTO USERS (username, password_hash, role, is_active, password_is_default) VALUES ('sekretaris', ?, 'admin', 1, 0)"
    ).run(initialHash);
  } else if (envAdminPass) {
    db.prepare('UPDATE USERS SET password_hash = ?, password_is_default = 0 WHERE user_id = ?').run(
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
  } else {
    syncCanonicalMpi3aData();
  }

  // Ensure all existing student accounts with empty password get initial NIM password hash
  ensureInitialStudentPasswords();

  // Upgrade legacy scheduled notifications to include rich judul/pesan & H-1 + Hari H reminders
  upgradeExistingScheduledNotifications();
  // Seed 3 testing demo notifications once so user can immediately preview unread/read states
  ensureDemoNotifications();
}

function seedMpi3aClassData(): void {
  const insertUser = db.prepare(
    "INSERT INTO USERS (username, password_hash, role, is_active, password_is_default) VALUES (?, ?, 'mahasiswa', 1, 1)"
  );
  const insertMhs = db.prepare('INSERT INTO MAHASISWA (user_id, nim, nama, kelas) VALUES (?, ?, ?, ?)');

  const mhsIds: Record<string, number> = {};
  for (const s of MPI3A_STUDENTS) {
    const uRes = insertUser.run(s.nim, hashPassword(s.nim));
    const mRes = insertMhs.run(Number(uRes.lastInsertRowid), s.nim, s.nama, s.kelas);
    mhsIds[s.nim] = Number(mRes.lastInsertRowid);
  }

  const insertMk = db.prepare(`
    INSERT INTO MATA_KULIAH (
      nama_mata_kuliah, kode_mata_kuliah, hari, jam_ke,
      waktu_mulai_kuliah, waktu_selesai_kuliah, ruang, dosen_pengampu, pj_mata_kuliah
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const mkIds: Record<string, number> = {};
  for (const c of MPI3A_COURSES) {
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

const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function getIndonesianDayName(ymd: string): string {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(dt.getTime())) return '';
  return HARI_ID[dt.getDay()] || '';
}

function extractRoom(keterangan: string, fallbackRoom: string): string {
  if (keterangan) {
    const match = keterangan.match(/Ruang\s+([^·,\n]+)/i);
    if (match && match[1]) {
      return `Ruang ${match[1].trim()}`;
    }
  }
  if (fallbackRoom) {
    return fallbackRoom.toLowerCase().startsWith('ruang') ? fallbackRoom : `Ruang ${fallbackRoom}`;
  }
  return 'Ruang menyesuaikan';
}

function formatAnggotaRingkas(names: string[]): string {
  if (names.length === 0) return '-';
  if (names.length <= 4) return names.join(', ');
  return `${names.slice(0, 4).join(', ')}, dst.`;
}

export interface DefaultReminderOffset {
  label: string;
  minutesBefore: number;
}

export const DEFAULT_REMINDER_OFFSETS: DefaultReminderOffset[] = [
  { label: 'H-1 Presentasi', minutesBefore: 24 * 60 },
  { label: 'Hari H (Dimulai)', minutesBefore: 0 },
];

export function buildReminderContent(
  kind: 'h1' | 'hari-h' | 'other',
  label: string,
  info: {
    nama_kelompok: string;
    nama_mata_kuliah: string;
    hari: string;
    tanggal: string;
    waktu_mulai: string;
    waktu_selesai: string;
    keterangan: string;
    ruang_mk: string;
    anggota_names: string[];
  }
): { judul: string; pesan: string; ruang: string; anggota_ringkas: string } {
  const hariLabel = getIndonesianDayName(info.tanggal) || info.hari || '';
  const ruangLabel = extractRoom(info.keterangan, info.ruang_mk);
  const anggotaRingkas = formatAnggotaRingkas(info.anggota_names);

  const detail = `${info.nama_kelompok} - ${info.nama_mata_kuliah}, ${hariLabel} ${info.waktu_mulai}-${info.waktu_selesai}, ${ruangLabel}, Anggota: ${anggotaRingkas}`;

  if (kind === 'h1') {
    return {
      judul: 'Pengingat Presentasi Besok',
      pesan: `Besok ada presentasi! ${detail}`,
      ruang: ruangLabel,
      anggota_ringkas: anggotaRingkas,
    };
  }
  if (kind === 'hari-h') {
    return {
      judul: 'Presentasi Dimulai Sekarang',
      pesan: `Presentasi dimulai sekarang! ${detail}`,
      ruang: ruangLabel,
      anggota_ringkas: anggotaRingkas,
    };
  }
  return {
    judul: `Pengingat Presentasi (${label})`,
    pesan: detail,
    ruang: ruangLabel,
    anggota_ringkas: anggotaRingkas,
  };
}

function classifyReminderKind(label: string, minutesBefore?: number): 'h1' | 'hari-h' | 'other' {
  const lower = label.toLowerCase();
  if (minutesBefore === 24 * 60 || lower.includes('h-1') || lower.includes('1 hari') || lower.includes('besok')) {
    return 'h1';
  }
  if (minutesBefore === 0 || lower.includes('hari h') || lower.includes('dimulai') || lower.includes('saat mulai')) {
    return 'hari-h';
  }
  return 'other';
}

function getJadwalNotificationMeta(jadwalId: number) {
  const row = db
    .prepare(`
      SELECT jp.jadwal_id, jp.kelompok_id, jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai,
             jp.status, jp.keterangan,
             k.nama_kelompok,
             mk.nama_mata_kuliah, mk.hari, mk.ruang as ruang_mk
      FROM JADWAL_PRESENTASI jp
      JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
      JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
      WHERE jp.jadwal_id = ?
    `)
    .get(jadwalId) as
    | {
        jadwal_id: number;
        kelompok_id: number;
        materi: string;
        tanggal: string;
        waktu_mulai: string;
        waktu_selesai: string;
        status: string;
        keterangan: string;
        nama_kelompok: string;
        nama_mata_kuliah: string;
        hari: string;
        ruang_mk: string;
      }
    | undefined;

  if (!row) return null;

  const members = db
    .prepare(`
      SELECT m.mahasiswa_id, m.nama
      FROM ANGGOTA_KELOMPOK ak
      JOIN MAHASISWA m ON m.mahasiswa_id = ak.mahasiswa_id
      WHERE ak.kelompok_id = ?
      ORDER BY m.nama ASC
    `)
    .all(row.kelompok_id) as Array<{ mahasiswa_id: number; nama: string }>;

  return { row, members };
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
  offsets: DefaultReminderOffset[] = DEFAULT_REMINDER_OFFSETS
): void {
  const meta = getJadwalNotificationMeta(jadwalId);
  if (!meta) return;
  const { row: jadwal, members } = meta;

  db.prepare("DELETE FROM NOTIFIKASI WHERE jadwal_id = ? AND status_kirim = 'Terjadwal' AND is_demo = 0").run(jadwalId);

  if (jadwal.status === 'Selesai') {
    db.prepare(
      "UPDATE NOTIFIKASI SET status_kirim = 'Dibatalkan' WHERE jadwal_id = ? AND status_kirim = 'Terjadwal' AND is_demo = 0"
    ).run(jadwalId);
    return;
  }

  const anggotaNames = members.map((m) => m.nama);
  const insertNotif = db.prepare(`
    INSERT INTO NOTIFIKASI (
      mahasiswa_id, jadwal_id, waktu_kirim, jenis_pengingat, status_kirim,
      judul, pesan, ruang, anggota_ringkas, is_read_admin, is_demo
    )
    VALUES (?, ?, ?, ?, 'Terjadwal', ?, ?, ?, ?, 0, 0)
  `);

  for (const m of members) {
    for (const off of offsets) {
      const waktuKirim = computeReminderTimestamp(jadwal.tanggal, jadwal.waktu_mulai, off.minutesBefore);
      const kind = classifyReminderKind(off.label, off.minutesBefore);
      const content = buildReminderContent(kind, off.label, {
        ...jadwal,
        anggota_names: anggotaNames,
      });
      insertNotif.run(
        m.mahasiswa_id,
        jadwal.jadwal_id,
        waktuKirim,
        off.label,
        content.judul,
        content.pesan,
        content.ruang,
        content.anggota_ringkas
      );
    }
  }
}

export function syncStudentReminderSettings(
  mahasiswaId: number,
  offsets: DefaultReminderOffset[]
): void {
  db.prepare("DELETE FROM NOTIFIKASI WHERE mahasiswa_id = ? AND status_kirim = 'Terjadwal' AND is_demo = 0").run(
    mahasiswaId
  );

  const jadwals = db
    .prepare(`
      SELECT jp.jadwal_id
      FROM JADWAL_PRESENTASI jp
      JOIN ANGGOTA_KELOMPOK ak ON ak.kelompok_id = jp.kelompok_id
      WHERE ak.mahasiswa_id = ? AND jp.status = 'Belum'
    `)
    .all(mahasiswaId) as Array<{ jadwal_id: number }>;

  const insertNotif = db.prepare(`
    INSERT INTO NOTIFIKASI (
      mahasiswa_id, jadwal_id, waktu_kirim, jenis_pengingat, status_kirim,
      judul, pesan, ruang, anggota_ringkas, is_read_admin, is_demo
    )
    VALUES (?, ?, ?, ?, 'Terjadwal', ?, ?, ?, ?, 0, 0)
  `);

  for (const j of jadwals) {
    const meta = getJadwalNotificationMeta(j.jadwal_id);
    if (!meta) continue;
    const anggotaNames = meta.members.map((m) => m.nama);
    for (const off of offsets) {
      const waktuKirim = computeReminderTimestamp(meta.row.tanggal, meta.row.waktu_mulai, off.minutesBefore);
      const kind = classifyReminderKind(off.label, off.minutesBefore);
      const content = buildReminderContent(kind, off.label, {
        ...meta.row,
        anggota_names: anggotaNames,
      });
      insertNotif.run(
        mahasiswaId,
        j.jadwal_id,
        waktuKirim,
        off.label,
        content.judul,
        content.pesan,
        content.ruang,
        content.anggota_ringkas
      );
    }
  }
}

function upgradeExistingScheduledNotifications(): void {
  const needsUpgrade = db
    .prepare("SELECT DISTINCT jadwal_id FROM NOTIFIKASI WHERE is_demo = 0 AND (judul = '' OR jenis_pengingat = '1 Jam Sebelum')")
    .all() as Array<{ jadwal_id: number }>;

  for (const item of needsUpgrade) {
    syncNotificationsForJadwal(item.jadwal_id, DEFAULT_REMINDER_OFFSETS);
  }
}

function ensureDemoNotifications(): void {
  const demoCount = db.prepare('SELECT COUNT(*) as c FROM NOTIFIKASI WHERE is_demo = 1').get() as { c: number };
  if (demoCount.c > 0) return;

  const activeJadwals = db
    .prepare(`
      SELECT jadwal_id
      FROM JADWAL_PRESENTASI
      WHERE status = 'Belum'
      ORDER BY tanggal ASC, waktu_mulai ASC
      LIMIT 3
    `)
    .all() as Array<{ jadwal_id: number }>;

  const fallbackJadwals =
    activeJadwals.length > 0
      ? activeJadwals
      : (db.prepare('SELECT jadwal_id FROM JADWAL_PRESENTASI ORDER BY jadwal_id ASC LIMIT 3').all() as Array<{
          jadwal_id: number;
        }>);

  if (fallbackJadwals.length === 0) return;

  const now = Date.now();
  const configs: Array<{
    jadwalId: number;
    kind: 'hari-h' | 'h1';
    label: string;
    status: 'Terkirim' | 'Dibaca';
    isReadAdmin: number;
    waktuKirim: string;
  }> = [];

  if (fallbackJadwals[0]) {
    configs.push({
      jadwalId: fallbackJadwals[0].jadwal_id,
      kind: 'hari-h',
      label: 'Hari H (Dimulai)',
      status: 'Terkirim',
      isReadAdmin: 0,
      waktuKirim: new Date(now - 5 * 60 * 1000).toISOString(),
    });
  }
  if (fallbackJadwals[1]) {
    configs.push({
      jadwalId: fallbackJadwals[1].jadwal_id,
      kind: 'h1',
      label: 'H-1 Presentasi',
      status: 'Terkirim',
      isReadAdmin: 0,
      waktuKirim: new Date(now - 45 * 60 * 1000).toISOString(),
    });
  }
  if (fallbackJadwals[2]) {
    configs.push({
      jadwalId: fallbackJadwals[2].jadwal_id,
      kind: 'h1',
      label: 'H-1 Presentasi',
      status: 'Dibaca',
      isReadAdmin: 1,
      waktuKirim: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
    });
  }

  const insertNotif = db.prepare(`
    INSERT INTO NOTIFIKASI (
      mahasiswa_id, jadwal_id, waktu_kirim, jenis_pengingat, status_kirim,
      judul, pesan, ruang, anggota_ringkas, is_read_admin, is_demo
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const cfg of configs) {
    const meta = getJadwalNotificationMeta(cfg.jadwalId);
    if (!meta || meta.members.length === 0) continue;
    const anggotaNames = meta.members.map((m) => m.nama);
    const content = buildReminderContent(cfg.kind, cfg.label, {
      ...meta.row,
      anggota_names: anggotaNames,
    });
    for (const m of meta.members) {
      insertNotif.run(
        m.mahasiswa_id,
        cfg.jadwalId,
        cfg.waktuKirim,
        cfg.label,
        cfg.status,
        content.judul,
        content.pesan,
        content.ruang,
        content.anggota_ringkas,
        cfg.isReadAdmin
      );
    }
  }
}
