import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  db,
  hashPassword,
  initDatabase,
  syncNotificationsForJadwal,
  syncStudentReminderSettings,
  verifyPassword,
} from './server/db.ts';
import {
  extractTokensFromRequest,
  requireAdmin,
  requireAuth,
  revokeAuthToken,
  signAuthToken,
  type AuthedRequest,
} from './server/auth.ts';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

function setSessionCookie(res: express.Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `presenta_session=${encodeURIComponent(token)}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: express.Response): void {
  res.setHeader(
    'Set-Cookie',
    'presenta_session=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned'
  );
}

// Helper to hydrate schedule rows with group, course, and members
interface RawJadwalRow {
  jadwal_id: number;
  kelompok_id: number;
  materi: string;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  status: 'Belum' | 'Selesai';
  keterangan: string;
  nama_kelompok: string;
  mata_kuliah_id: number;
  nama_mata_kuliah: string;
  kode_mata_kuliah: string;
}

interface MemberRow {
  mahasiswa_id: number;
  nim: string;
  nama: string;
  kelas: string;
}

function hydrateJadwalList(rows: RawJadwalRow[]) {
  if (rows.length === 0) return [];
  const memberStmt = db.prepare(`
    SELECT m.mahasiswa_id, m.nim, m.nama, m.kelas
    FROM ANGGOTA_KELOMPOK ak
    JOIN MAHASISWA m ON m.mahasiswa_id = ak.mahasiswa_id
    WHERE ak.kelompok_id = ?
    ORDER BY m.nama ASC
  `);

  return rows.map((row) => ({
    ...row,
    anggota: memberStmt.all(row.kelompok_id) as unknown as MemberRow[],
  }));
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Auth bootstrap status (does not expose secrets)
app.get('/api/auth/bootstrap-status', (_req, res) => {
  const adminRow = db
    .prepare("SELECT password_hash FROM USERS WHERE username = 'sekretaris' AND role = 'admin'")
    .get() as { password_hash: string } | undefined;

  const envPassConfigured = Boolean((process.env.ADMIN_PASSCODE || '').trim());
  const adminConfigured = envPassConfigured || Boolean(adminRow && adminRow.password_hash.length > 0);

  const studentsPreview = db
    .prepare(`
      SELECT m.mahasiswa_id, m.nim, m.nama, m.kelas,
             CASE WHEN u.password_hash IS NOT NULL AND u.password_hash != '' THEN 1 ELSE 0 END as has_password,
             u.password_is_default
      FROM MAHASISWA m
      JOIN USERS u ON u.user_id = m.user_id
      WHERE u.is_active = 1
      ORDER BY m.nim ASC
    `)
    .all() as Array<{
    mahasiswa_id: number;
    nim: string;
    nama: string;
    kelas: string;
    has_password: number;
    password_is_default: number;
  }>;

  res.json({
    adminConfigured,
    adminEnvOverride: envAdminIsSet(),
    studentsPreview,
  });
});

function envAdminIsSet(): boolean {
  return Boolean((process.env.ADMIN_PASSCODE || '').trim());
}

// First-run admin password setup (locks automatically once claimed or when ADMIN_PASSCODE env is set)
app.post('/api/auth/admin-setup', (req, res) => {
  if (envAdminIsSet()) {
    res.status(409).json({ error: 'Kata sandi sekretaris sudah diatur melalui konfigurasi lingkungan.' });
    return;
  }

  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (password.length < 6) {
    res.status(400).json({ error: 'Kata sandi minimal harus 6 karakter.' });
    return;
  }

  const adminUser = db
    .prepare("SELECT user_id, username, password_hash, role, is_active FROM USERS WHERE username = 'sekretaris' AND role = 'admin'")
    .get() as
    | { user_id: number; username: string; password_hash: string; role: 'admin'; is_active: number }
    | undefined;

  if (!adminUser) {
    res.status(500).json({ error: 'Akun admin tidak ditemukan.' });
    return;
  }

  if (adminUser.password_hash && adminUser.password_hash.length > 0) {
    res.status(409).json({ error: 'Akun sekretaris sudah diaktifkan. Silakan login menggunakan kata sandi.' });
    return;
  }

  const hashed = hashPassword(password);
  const updateRes = db
    .prepare(
      "UPDATE USERS SET password_hash = ?, password_is_default = 0 WHERE user_id = ? AND (password_hash = '' OR password_hash IS NULL)"
    )
    .run(hashed, adminUser.user_id);

  if (updateRes.changes === 0) {
    res.status(409).json({ error: 'Akun sekretaris sudah diaktifkan.' });
    return;
  }

  const authCtx = {
    user_id: adminUser.user_id,
    username: adminUser.username,
    role: 'admin' as const,
    mahasiswa_id: null,
    password_is_default: 0,
  };
  const token = signAuthToken(authCtx);
  setSessionCookie(res, token);
  res.json({ token, user: authCtx, mahasiswa: null });
});

// Login for Admin (Sekretaris) and Mahasiswa (Dosen does not log in)
app.post('/api/auth/login', (req, res) => {
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
  const usernameInput = rawUsername.trim().replace(/\s+/g, ' ');
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const expectedRole =
    req.body?.expectedRole === 'admin' || req.body?.expectedRole === 'mahasiswa'
      ? req.body.expectedRole
      : null;

  if (!usernameInput || !password) {
    res.status(400).json({
      error:
        expectedRole === 'mahasiswa'
          ? 'Nama Lengkap dan password wajib diisi.'
          : 'Username dan password wajib diisi.',
    });
    return;
  }

  type UserRow = {
    user_id: number;
    username: string;
    password_hash: string;
    role: 'admin' | 'mahasiswa';
    is_active: number;
    password_is_default: number;
  };

  let user: UserRow | undefined;

  if (expectedRole === 'admin') {
    user = db
      .prepare(
        "SELECT user_id, username, password_hash, role, is_active, password_is_default FROM USERS WHERE lower(username) = lower(?) AND role = 'admin'"
      )
      .get(usernameInput) as UserRow | undefined;
  } else {
    // Mahasiswa login: match by Nama Lengkap (preferred) or fallback to NIM/username
    user = db
      .prepare(`
        SELECT u.user_id, u.username, u.password_hash, u.role, u.is_active, u.password_is_default
        FROM USERS u
        JOIN MAHASISWA m ON m.user_id = u.user_id
        WHERE u.role = 'mahasiswa'
          AND (lower(trim(m.nama)) = lower(?) OR lower(u.username) = lower(?))
        LIMIT 1
      `)
      .get(usernameInput, usernameInput) as UserRow | undefined;

    if (!user && !expectedRole) {
      user = db
        .prepare(
          'SELECT user_id, username, password_hash, role, is_active, password_is_default FROM USERS WHERE lower(username) = lower(?)'
        )
        .get(usernameInput) as UserRow | undefined;
    }
  }

  if (!user || user.is_active !== 1) {
    res.status(401).json({
      error:
        expectedRole === 'mahasiswa'
          ? 'Nama mahasiswa tidak ditemukan. Pastikan ejaan Nama Lengkap sesuai daftar absen MPI 3A.'
          : 'Akun sekretaris tidak ditemukan atau tidak aktif.',
    });
    return;
  }

  if (expectedRole && user.role !== expectedRole) {
    res.status(403).json({
      error:
        expectedRole === 'admin'
          ? 'Akun ini bukan akun Sekretaris Kelas (Admin).'
          : 'Silakan gunakan tab Login Sekretaris untuk akun Admin.',
    });
    return;
  }

  if (user.role === 'admin' && envAdminIsSet()) {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (password !== envPass) {
      res.status(401).json({ error: 'Password sekretaris salah.' });
      return;
    }
  } else {
    if (!user.password_hash) {
      res.status(401).json({
        error:
          user.role === 'admin'
            ? 'Akun sekretaris belum diaktifkan. Silakan buat password terlebih dahulu.'
            : 'Akun mahasiswa belum memiliki password aktif. Hubungi Sekretaris Kelas.',
      });
      return;
    }
    if (!verifyPassword(password, user.password_hash)) {
      res.status(401).json({
        error:
          user.role === 'mahasiswa'
            ? 'Password salah. Jika belum pernah diganti, gunakan NIM Anda sebagai password awal.'
            : 'Username atau password sekretaris salah.',
      });
      return;
    }
  }

  let mahasiswa: MemberRow | null = null;
  if (user.role === 'mahasiswa') {
    mahasiswa =
      (db
        .prepare('SELECT mahasiswa_id, nim, nama, kelas FROM MAHASISWA WHERE user_id = ?')
        .get(user.user_id) as MemberRow | undefined) || null;
  }

  const authCtx = {
    user_id: user.user_id,
    username: user.username,
    role: user.role,
    mahasiswa_id: mahasiswa ? mahasiswa.mahasiswa_id : null,
    password_is_default: user.role === 'admin' && envAdminIsSet() ? 0 : user.password_is_default ?? 0,
  };
  const token = signAuthToken(authCtx);
  setSessionCookie(res, token);
  res.json({ token, user: authCtx, mahasiswa });
});

// Student first-time account activation or new student self-registration
app.post('/api/auth/mahasiswa-claim', (req, res) => {
  const nim = typeof req.body?.nim === 'string' ? req.body.nim.trim() : '';
  const nama = typeof req.body?.nama === 'string' ? req.body.nama.trim() : '';
  const kelas = typeof req.body?.kelas === 'string' ? req.body.kelas.trim() : 'MPI 3A';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!nim || password.length < 6) {
    res.status(400).json({ error: 'NIM wajib diisi dan kata sandi minimal 6 karakter.' });
    return;
  }

  const existingMhs = db
    .prepare(`
      SELECT m.mahasiswa_id, m.user_id, m.nim, m.nama, m.kelas, u.password_hash, u.username
      FROM MAHASISWA m
      JOIN USERS u ON u.user_id = m.user_id
      WHERE m.nim = ?
    `)
    .get(nim) as
    | {
        mahasiswa_id: number;
        user_id: number;
        nim: string;
        nama: string;
        kelas: string;
        password_hash: string;
        username: string;
      }
    | undefined;

  if (existingMhs) {
    if (existingMhs.password_hash && existingMhs.password_hash.length > 0) {
      res.status(409).json({ error: 'Akun mahasiswa dengan NIM ini sudah aktif. Silakan langsung login.' });
      return;
    }

    const hashed = hashPassword(password);
    db.prepare('UPDATE USERS SET password_hash = ?, password_is_default = 0 WHERE user_id = ?').run(
      hashed,
      existingMhs.user_id
    );

    const authCtx = {
      user_id: existingMhs.user_id,
      username: existingMhs.username,
      role: 'mahasiswa' as const,
      mahasiswa_id: existingMhs.mahasiswa_id,
      password_is_default: 0,
    };
    const token = signAuthToken(authCtx);
    setSessionCookie(res, token);
    res.json({
      token,
      user: authCtx,
      mahasiswa: {
        mahasiswa_id: existingMhs.mahasiswa_id,
        nim: existingMhs.nim,
        nama: existingMhs.nama,
        kelas: existingMhs.kelas,
      },
    });
    return;
  }

  // Register new student account
  if (!nama) {
    res.status(400).json({ error: 'Nama lengkap mahasiswa wajib diisi untuk pendaftaran baru.' });
    return;
  }

  const dupUser = db.prepare('SELECT user_id FROM USERS WHERE lower(username) = lower(?)').get(nim);
  if (dupUser) {
    res.status(409).json({ error: 'NIM sudah terdaftar.' });
    return;
  }

  const hashed = hashPassword(password);
  const userRes = db
    .prepare(
      "INSERT INTO USERS (username, password_hash, role, is_active, password_is_default) VALUES (?, ?, 'mahasiswa', 1, 0)"
    )
    .run(nim, hashed);
  const userId = Number(userRes.lastInsertRowid);

  const mhsRes = db
    .prepare('INSERT INTO MAHASISWA (user_id, nim, nama, kelas) VALUES (?, ?, ?, ?)')
    .run(userId, nim, nama, kelas || 'MPI 3A');
  const mahasiswaId = Number(mhsRes.lastInsertRowid);

  const authCtx = {
    user_id: userId,
    username: nim,
    role: 'mahasiswa' as const,
    mahasiswa_id: mahasiswaId,
    password_is_default: 0,
  };
  const token = signAuthToken(authCtx);
  setSessionCookie(res, token);
  res.status(201).json({
    token,
    user: authCtx,
    mahasiswa: {
      mahasiswa_id: mahasiswaId,
      nim,
      nama,
      kelas: kelas || 'MPI 3A',
    },
  });
});

app.post('/api/auth/logout', (req, res) => {
  const tokens = extractTokensFromRequest(req);
  for (const t of tokens) {
    revokeAuthToken(t);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const auth = req.auth!;
  let mahasiswa: MemberRow | null = null;
  if (auth.mahasiswa_id) {
    mahasiswa =
      (db
        .prepare('SELECT mahasiswa_id, nim, nama, kelas FROM MAHASISWA WHERE mahasiswa_id = ?')
        .get(auth.mahasiswa_id) as MemberRow | undefined) || null;
  }
  res.json({ user: auth, mahasiswa });
});

// Change password for logged-in Sekretaris (Admin) or Mahasiswa
app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const auth = req.auth!;
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword) {
    res.status(400).json({ error: 'Password saat ini wajib diisi.' });
    return;
  }
  if (!newPassword.trim() || newPassword.length > 128) {
    res.status(400).json({ error: 'Password baru tidak boleh kosong (maksimal 128 karakter).' });
    return;
  }

  if (auth.role === 'admin' && envAdminIsSet()) {
    res.status(409).json({
      error: 'Password sekretaris dikunci oleh konfigurasi lingkungan server dan tidak bisa diubah dari aplikasi.',
    });
    return;
  }

  const userRow = db
    .prepare('SELECT user_id, password_hash FROM USERS WHERE user_id = ? AND is_active = 1')
    .get(auth.user_id) as { user_id: number; password_hash: string } | undefined;

  if (!userRow) {
    res.status(404).json({ error: 'Akun tidak ditemukan.' });
    return;
  }

  if (!verifyPassword(currentPassword, userRow.password_hash)) {
    res.status(401).json({ error: 'Password saat ini salah.' });
    return;
  }

  const nextHash = hashPassword(newPassword);
  db.prepare('UPDATE USERS SET password_hash = ?, password_is_default = 0 WHERE user_id = ?').run(
    nextHash,
    userRow.user_id
  );

  res.json({
    ok: true,
    user: {
      ...auth,
      password_is_default: 0,
    },
  });
});

// ================= MAHASISWA =================
app.get('/api/mahasiswa', requireAuth, (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  let rows: MemberRow[];
  if (q) {
    const like = `%${q}%`;
    rows = db
      .prepare(`
        SELECT m.mahasiswa_id, m.nim, m.nama, m.kelas,
               CASE WHEN u.password_hash IS NOT NULL AND u.password_hash != '' THEN 1 ELSE 0 END as has_password,
               u.password_is_default
        FROM MAHASISWA m
        JOIN USERS u ON u.user_id = m.user_id
        WHERE u.is_active = 1 AND (m.nama LIKE ? OR m.nim LIKE ? OR m.kelas LIKE ?)
        ORDER BY m.nim ASC
      `)
      .all(like, like, like) as unknown as MemberRow[];
  } else {
    rows = db
      .prepare(`
        SELECT m.mahasiswa_id, m.nim, m.nama, m.kelas,
               CASE WHEN u.password_hash IS NOT NULL AND u.password_hash != '' THEN 1 ELSE 0 END as has_password,
               u.password_is_default
        FROM MAHASISWA m
        JOIN USERS u ON u.user_id = m.user_id
        WHERE u.is_active = 1
        ORDER BY m.nim ASC
      `)
      .all() as unknown as MemberRow[];
  }
  res.json(rows);
});

app.post('/api/mahasiswa', requireAdmin, (req, res) => {
  const nim = typeof req.body?.nim === 'string' ? req.body.nim.trim() : '';
  const nama = typeof req.body?.nama === 'string' ? req.body.nama.trim() : '';
  const kelas = typeof req.body?.kelas === 'string' ? req.body.kelas.trim() : 'MPI 3A';
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

  if (!nim || !nama) {
    res.status(400).json({ error: 'NIM dan nama mahasiswa wajib diisi.' });
    return;
  }

  const existing = db.prepare('SELECT mahasiswa_id FROM MAHASISWA WHERE nim = ?').get(nim);
  if (existing) {
    res.status(409).json({ error: 'Mahasiswa dengan NIM tersebut sudah terdaftar.' });
    return;
  }

  // Default password for newly created student is their NIM
  const isDefaultPw = password.length === 0;
  const hashed = isDefaultPw ? hashPassword(nim) : hashPassword(password);
  const uRes = db
    .prepare(
      "INSERT INTO USERS (username, password_hash, role, is_active, password_is_default) VALUES (?, ?, 'mahasiswa', 1, ?)"
    )
    .run(nim, hashed, isDefaultPw ? 1 : 0);
  const mRes = db
    .prepare('INSERT INTO MAHASISWA (user_id, nim, nama, kelas) VALUES (?, ?, ?, ?)')
    .run(Number(uRes.lastInsertRowid), nim, nama, kelas || 'MPI 3A');

  const created = db
    .prepare(`
      SELECT m.mahasiswa_id, m.nim, m.nama, m.kelas,
             1 as has_password, u.password_is_default
      FROM MAHASISWA m
      JOIN USERS u ON u.user_id = m.user_id
      WHERE m.mahasiswa_id = ?
    `)
    .get(Number(mRes.lastInsertRowid));
  res.status(201).json(created);
});

// Reset forgotten student password back to their NIM (Admin/Sekretaris only)
app.post('/api/mahasiswa/:id/reset-password', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'ID mahasiswa tidak valid.' });
    return;
  }
  const mhs = db
    .prepare('SELECT mahasiswa_id, user_id, nim, nama FROM MAHASISWA WHERE mahasiswa_id = ?')
    .get(id) as { mahasiswa_id: number; user_id: number; nim: string; nama: string } | undefined;

  if (!mhs) {
    res.status(404).json({ error: 'Mahasiswa tidak ditemukan.' });
    return;
  }

  const defaultHash = hashPassword(mhs.nim);
  db.prepare('UPDATE USERS SET password_hash = ?, password_is_default = 1 WHERE user_id = ?').run(
    defaultHash,
    mhs.user_id
  );

  res.json({ ok: true, mahasiswa_id: mhs.mahasiswa_id, nama: mhs.nama, nim: mhs.nim });
});

app.delete('/api/mahasiswa/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'ID mahasiswa tidak valid.' });
    return;
  }
  const mhs = db.prepare('SELECT user_id FROM MAHASISWA WHERE mahasiswa_id = ?').get(id) as
    | { user_id: number }
    | undefined;
  if (!mhs) {
    res.status(404).json({ error: 'Mahasiswa tidak ditemukan.' });
    return;
  }
  // Deleting USERS row cascades to MAHASISWA, ANGGOTA_KELOMPOK, and NOTIFIKASI
  db.prepare('DELETE FROM USERS WHERE user_id = ?').run(mhs.user_id);
  res.json({ ok: true });
});

// ================= MATA KULIAH =================
app.get('/api/mata-kuliah', requireAuth, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT mata_kuliah_id, nama_mata_kuliah, kode_mata_kuliah,
             hari, jam_ke, waktu_mulai_kuliah, waktu_selesai_kuliah,
             ruang, dosen_pengampu, pj_mata_kuliah
      FROM MATA_KULIAH
      ORDER BY
        CASE hari
          WHEN 'Senin' THEN 1
          WHEN 'Selasa' THEN 2
          WHEN 'Rabu' THEN 3
          WHEN 'Kamis' THEN 4
          WHEN 'Jumat' THEN 5
          WHEN 'Jum''at' THEN 5
          ELSE 6
        END,
        waktu_mulai_kuliah ASC,
        nama_mata_kuliah ASC
    `)
    .all();
  res.json(rows);
});

app.post('/api/mata-kuliah', requireAdmin, (req, res) => {
  const nama = typeof req.body?.nama_mata_kuliah === 'string' ? req.body.nama_mata_kuliah.trim() : '';
  const kode = typeof req.body?.kode_mata_kuliah === 'string' ? req.body.kode_mata_kuliah.trim().toUpperCase() : '';
  const hari = typeof req.body?.hari === 'string' ? req.body.hari.trim() : '';
  const jamKe = typeof req.body?.jam_ke === 'string' ? req.body.jam_ke.trim() : '';
  const waktuMulai = typeof req.body?.waktu_mulai_kuliah === 'string' ? req.body.waktu_mulai_kuliah.trim() : '';
  const waktuSelesai = typeof req.body?.waktu_selesai_kuliah === 'string' ? req.body.waktu_selesai_kuliah.trim() : '';
  const ruang = typeof req.body?.ruang === 'string' ? req.body.ruang.trim() : '';
  const dosen = typeof req.body?.dosen_pengampu === 'string' ? req.body.dosen_pengampu.trim() : '';
  const pj = typeof req.body?.pj_mata_kuliah === 'string' ? req.body.pj_mata_kuliah.trim() : '';

  if (!nama || !kode) {
    res.status(400).json({ error: 'Nama mata kuliah dan kode mata kuliah wajib diisi.' });
    return;
  }

  const dup = db.prepare('SELECT mata_kuliah_id FROM MATA_KULIAH WHERE upper(kode_mata_kuliah) = upper(?)').get(kode);
  if (dup) {
    res.status(409).json({ error: 'Kode mata kuliah sudah digunakan.' });
    return;
  }

  const info = db
    .prepare(`
      INSERT INTO MATA_KULIAH (
        nama_mata_kuliah, kode_mata_kuliah, hari, jam_ke,
        waktu_mulai_kuliah, waktu_selesai_kuliah, ruang, dosen_pengampu, pj_mata_kuliah
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(nama, kode, hari, jamKe, waktuMulai, waktuSelesai, ruang, dosen, pj);
  const created = db
    .prepare(`
      SELECT mata_kuliah_id, nama_mata_kuliah, kode_mata_kuliah,
             hari, jam_ke, waktu_mulai_kuliah, waktu_selesai_kuliah,
             ruang, dosen_pengampu, pj_mata_kuliah
      FROM MATA_KULIAH WHERE mata_kuliah_id = ?
    `)
    .get(Number(info.lastInsertRowid));
  res.status(201).json(created);
});

app.put('/api/mata-kuliah/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const nama = typeof req.body?.nama_mata_kuliah === 'string' ? req.body.nama_mata_kuliah.trim() : '';
  const kode = typeof req.body?.kode_mata_kuliah === 'string' ? req.body.kode_mata_kuliah.trim().toUpperCase() : '';
  const hari = typeof req.body?.hari === 'string' ? req.body.hari.trim() : '';
  const jamKe = typeof req.body?.jam_ke === 'string' ? req.body.jam_ke.trim() : '';
  const waktuMulai = typeof req.body?.waktu_mulai_kuliah === 'string' ? req.body.waktu_mulai_kuliah.trim() : '';
  const waktuSelesai = typeof req.body?.waktu_selesai_kuliah === 'string' ? req.body.waktu_selesai_kuliah.trim() : '';
  const ruang = typeof req.body?.ruang === 'string' ? req.body.ruang.trim() : '';
  const dosen = typeof req.body?.dosen_pengampu === 'string' ? req.body.dosen_pengampu.trim() : '';
  const pj = typeof req.body?.pj_mata_kuliah === 'string' ? req.body.pj_mata_kuliah.trim() : '';

  if (!Number.isInteger(id) || !nama || !kode) {
    res.status(400).json({ error: 'Data mata kuliah tidak lengkap.' });
    return;
  }

  const dup = db
    .prepare('SELECT mata_kuliah_id FROM MATA_KULIAH WHERE upper(kode_mata_kuliah) = upper(?) AND mata_kuliah_id != ?')
    .get(kode, id);
  if (dup) {
    res.status(409).json({ error: 'Kode mata kuliah sudah dipakai oleh mata kuliah lain.' });
    return;
  }

  const upd = db
    .prepare(`
      UPDATE MATA_KULIAH
      SET nama_mata_kuliah = ?, kode_mata_kuliah = ?, hari = ?, jam_ke = ?,
          waktu_mulai_kuliah = ?, waktu_selesai_kuliah = ?, ruang = ?, dosen_pengampu = ?, pj_mata_kuliah = ?
      WHERE mata_kuliah_id = ?
    `)
    .run(nama, kode, hari, jamKe, waktuMulai, waktuSelesai, ruang, dosen, pj, id);
  if (upd.changes === 0) {
    res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    return;
  }
  const updated = db
    .prepare(`
      SELECT mata_kuliah_id, nama_mata_kuliah, kode_mata_kuliah,
             hari, jam_ke, waktu_mulai_kuliah, waktu_selesai_kuliah,
             ruang, dosen_pengampu, pj_mata_kuliah
      FROM MATA_KULIAH WHERE mata_kuliah_id = ?
    `)
    .get(id);
  res.json(updated);
});

app.delete('/api/mata-kuliah/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'ID tidak valid.' });
    return;
  }
  const del = db.prepare('DELETE FROM MATA_KULIAH WHERE mata_kuliah_id = ?').run(id);
  if (del.changes === 0) {
    res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    return;
  }
  res.json({ ok: true });
});

// ================= KELOMPOK & ANGGOTA_KELOMPOK =================
app.get('/api/kelompok', requireAuth, (_req, res) => {
  const groups = db
    .prepare(`
      SELECT k.kelompok_id, k.mata_kuliah_id, k.nama_kelompok,
             mk.nama_mata_kuliah, mk.kode_mata_kuliah
      FROM KELOMPOK k
      JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
      ORDER BY mk.nama_mata_kuliah ASC, k.nama_kelompok ASC
    `)
    .all() as Array<{
    kelompok_id: number;
    mata_kuliah_id: number;
    nama_kelompok: string;
    nama_mata_kuliah: string;
    kode_mata_kuliah: string;
  }>;

  const memberStmt = db.prepare(`
    SELECT m.mahasiswa_id, m.nim, m.nama, m.kelas
    FROM ANGGOTA_KELOMPOK ak
    JOIN MAHASISWA m ON m.mahasiswa_id = ak.mahasiswa_id
    WHERE ak.kelompok_id = ?
    ORDER BY m.nama ASC
  `);

  const result = groups.map((g) => ({
    ...g,
    anggota: memberStmt.all(g.kelompok_id) as unknown as MemberRow[],
  }));
  res.json(result);
});

app.post('/api/kelompok', requireAdmin, (req, res) => {
  const mataKuliahId = Number(req.body?.mata_kuliah_id);
  const namaKelompok = typeof req.body?.nama_kelompok === 'string' ? req.body.nama_kelompok.trim() : '';
  const anggotaIds: number[] = Array.isArray(req.body?.anggota_ids)
    ? Array.from(new Set((req.body.anggota_ids as unknown[]).map(Number).filter(Number.isInteger)))
    : [];

  if (!Number.isInteger(mataKuliahId) || !namaKelompok) {
    res.status(400).json({ error: 'Mata kuliah dan nama/nomor kelompok wajib diisi.' });
    return;
  }
  if (anggotaIds.length === 0) {
    res.status(400).json({ error: 'Setiap kelompok wajib memiliki minimal satu anggota mahasiswa.' });
    return;
  }

  const mkExists = db.prepare('SELECT mata_kuliah_id FROM MATA_KULIAH WHERE mata_kuliah_id = ?').get(mataKuliahId);
  if (!mkExists) {
    res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    return;
  }

  const ins = db.prepare('INSERT INTO KELOMPOK (mata_kuliah_id, nama_kelompok) VALUES (?, ?)').run(
    mataKuliahId,
    namaKelompok
  );
  const kelompokId = Number(ins.lastInsertRowid);

  const insertMember = db.prepare('INSERT OR IGNORE INTO ANGGOTA_KELOMPOK (kelompok_id, mahasiswa_id) VALUES (?, ?)');
  for (const mId of anggotaIds) {
    insertMember.run(kelompokId, mId);
  }

  const created = db
    .prepare(`
      SELECT k.kelompok_id, k.mata_kuliah_id, k.nama_kelompok,
             mk.nama_mata_kuliah, mk.kode_mata_kuliah
      FROM KELOMPOK k
      JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
      WHERE k.kelompok_id = ?
    `)
    .get(kelompokId) as Record<string, unknown>;

  const anggota = db
    .prepare(`
      SELECT m.mahasiswa_id, m.nim, m.nama, m.kelas
      FROM ANGGOTA_KELOMPOK ak
      JOIN MAHASISWA m ON m.mahasiswa_id = ak.mahasiswa_id
      WHERE ak.kelompok_id = ?
      ORDER BY m.nama ASC
    `)
    .all(kelompokId);

  res.status(201).json({ ...created, anggota });
});

app.put('/api/kelompok/:id', requireAdmin, (req, res) => {
  const kelompokId = Number(req.params.id);
  const mataKuliahId = Number(req.body?.mata_kuliah_id);
  const namaKelompok = typeof req.body?.nama_kelompok === 'string' ? req.body.nama_kelompok.trim() : '';
  const anggotaIds: number[] = Array.isArray(req.body?.anggota_ids)
    ? Array.from(new Set((req.body.anggota_ids as unknown[]).map(Number).filter(Number.isInteger)))
    : [];

  if (!Number.isInteger(kelompokId) || !Number.isInteger(mataKuliahId) || !namaKelompok) {
    res.status(400).json({ error: 'Data kelompok tidak lengkap.' });
    return;
  }
  if (anggotaIds.length === 0) {
    res.status(400).json({ error: 'Setiap kelompok wajib memiliki minimal satu anggota mahasiswa.' });
    return;
  }

  const upd = db
    .prepare('UPDATE KELOMPOK SET mata_kuliah_id = ?, nama_kelompok = ? WHERE kelompok_id = ?')
    .run(mataKuliahId, namaKelompok, kelompokId);
  if (upd.changes === 0) {
    res.status(404).json({ error: 'Kelompok tidak ditemukan.' });
    return;
  }

  db.prepare('DELETE FROM ANGGOTA_KELOMPOK WHERE kelompok_id = ?').run(kelompokId);
  const insertMember = db.prepare('INSERT OR IGNORE INTO ANGGOTA_KELOMPOK (kelompok_id, mahasiswa_id) VALUES (?, ?)');
  for (const mId of anggotaIds) {
    insertMember.run(kelompokId, mId);
  }

  // Re-sync notifications for any schedule attached to this group
  const jadwals = db
    .prepare('SELECT jadwal_id FROM JADWAL_PRESENTASI WHERE kelompok_id = ?')
    .all(kelompokId) as Array<{ jadwal_id: number }>;
  for (const j of jadwals) {
    syncNotificationsForJadwal(j.jadwal_id);
  }

  res.json({ ok: true });
});

app.delete('/api/kelompok/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'ID tidak valid.' });
    return;
  }
  const del = db.prepare('DELETE FROM KELOMPOK WHERE kelompok_id = ?').run(id);
  if (del.changes === 0) {
    res.status(404).json({ error: 'Kelompok tidak ditemukan.' });
    return;
  }
  res.json({ ok: true });
});

// ================= JADWAL PRESENTASI =================
app.get('/api/jadwal', requireAuth, (req: AuthedRequest, res) => {
  const mahasiswaIdParam = req.query.mahasiswa_id ? Number(req.query.mahasiswa_id) : null;
  const mataKuliahIdParam = req.query.mata_kuliah_id ? Number(req.query.mata_kuliah_id) : null;
  const statusParam = typeof req.query.status === 'string' ? req.query.status : null;
  const searchParam = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  const whereClauses: string[] = [];
  const params: Array<string | number> = [];

  if (mahasiswaIdParam && Number.isInteger(mahasiswaIdParam)) {
    whereClauses.push(
      'EXISTS (SELECT 1 FROM ANGGOTA_KELOMPOK ak WHERE ak.kelompok_id = jp.kelompok_id AND ak.mahasiswa_id = ?)'
    );
    params.push(mahasiswaIdParam);
  }

  if (mataKuliahIdParam && Number.isInteger(mataKuliahIdParam)) {
    whereClauses.push('mk.mata_kuliah_id = ?');
    params.push(mataKuliahIdParam);
  }

  if (statusParam === 'Belum' || statusParam === 'Selesai') {
    whereClauses.push('jp.status = ?');
    params.push(statusParam);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const sql = `
    SELECT jp.jadwal_id, jp.kelompok_id, jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai,
           jp.status, jp.keterangan,
           k.nama_kelompok,
           mk.mata_kuliah_id, mk.nama_mata_kuliah, mk.kode_mata_kuliah
    FROM JADWAL_PRESENTASI jp
    JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
    JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
    ${whereSql}
    ORDER BY jp.tanggal ASC, jp.waktu_mulai ASC
  `;

  const rows = db.prepare(sql).all(...params) as unknown as RawJadwalRow[];
  let hydrated = hydrateJadwalList(rows);

  if (searchParam) {
    hydrated = hydrated.filter((item) => {
      const inText =
        item.materi.toLowerCase().includes(searchParam) ||
        item.nama_mata_kuliah.toLowerCase().includes(searchParam) ||
        item.kode_mata_kuliah.toLowerCase().includes(searchParam) ||
        item.nama_kelompok.toLowerCase().includes(searchParam) ||
        item.keterangan.toLowerCase().includes(searchParam);
      const inMembers = item.anggota.some(
        (m) => m.nama.toLowerCase().includes(searchParam) || m.nim.toLowerCase().includes(searchParam)
      );
      return inText || inMembers;
    });
  }

  res.json(hydrated);
});

app.get('/api/jadwal/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'ID jadwal tidak valid.' });
    return;
  }

  const row = db
    .prepare(`
      SELECT jp.jadwal_id, jp.kelompok_id, jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai,
             jp.status, jp.keterangan,
             k.nama_kelompok,
             mk.mata_kuliah_id, mk.nama_mata_kuliah, mk.kode_mata_kuliah
      FROM JADWAL_PRESENTASI jp
      JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
      JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
      WHERE jp.jadwal_id = ?
    `)
    .get(id) as RawJadwalRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Jadwal presentasi tidak ditemukan.' });
    return;
  }

  res.json(hydrateJadwalList([row])[0]);
});

app.post('/api/jadwal', requireAdmin, (req, res) => {
  const existingKelompokId = req.body?.kelompok_id ? Number(req.body.kelompok_id) : null;
  const mataKuliahId = req.body?.mata_kuliah_id ? Number(req.body.mata_kuliah_id) : null;
  const namaKelompok = typeof req.body?.nama_kelompok === 'string' ? req.body.nama_kelompok.trim() : '';
  const anggotaIds: number[] | null = Array.isArray(req.body?.anggota_ids)
    ? Array.from(new Set((req.body.anggota_ids as unknown[]).map(Number).filter(Number.isInteger)))
    : null;

  const materi = typeof req.body?.materi === 'string' ? req.body.materi.trim() : '';
  const tanggal = typeof req.body?.tanggal === 'string' ? req.body.tanggal.trim() : '';
  const waktuMulai = typeof req.body?.waktu_mulai === 'string' ? req.body.waktu_mulai.trim() : '';
  const waktuSelesai = typeof req.body?.waktu_selesai === 'string' ? req.body.waktu_selesai.trim() : '';
  const status = req.body?.status === 'Selesai' ? 'Selesai' : 'Belum';
  const keterangan = typeof req.body?.keterangan === 'string' ? req.body.keterangan.trim() : '';

  if (!materi || !tanggal || !waktuMulai || !waktuSelesai) {
    res.status(400).json({ error: 'Materi, tanggal, waktu mulai, dan waktu selesai wajib diisi.' });
    return;
  }

  let targetKelompokId = existingKelompokId;

  if (!targetKelompokId) {
    if (!mataKuliahId || !namaKelompok) {
      res.status(400).json({ error: 'Mata kuliah dan nomor/nama kelompok wajib dipilih atau diisi.' });
      return;
    }
    if (!anggotaIds || anggotaIds.length === 0) {
      res.status(400).json({ error: 'Pilih minimal satu anggota kelompok mahasiswa.' });
      return;
    }

    const mkExists = db.prepare('SELECT mata_kuliah_id FROM MATA_KULIAH WHERE mata_kuliah_id = ?').get(mataKuliahId);
    if (!mkExists) {
      res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
      return;
    }

    const grpIns = db
      .prepare('INSERT INTO KELOMPOK (mata_kuliah_id, nama_kelompok) VALUES (?, ?)')
      .run(mataKuliahId, namaKelompok);
    targetKelompokId = Number(grpIns.lastInsertRowid);

    const insAnggota = db.prepare('INSERT OR IGNORE INTO ANGGOTA_KELOMPOK (kelompok_id, mahasiswa_id) VALUES (?, ?)');
    for (const mId of anggotaIds) {
      insAnggota.run(targetKelompokId, mId);
    }
  } else {
    const grpExists = db.prepare('SELECT kelompok_id FROM KELOMPOK WHERE kelompok_id = ?').get(targetKelompokId);
    if (!grpExists) {
      res.status(404).json({ error: 'Kelompok tidak ditemukan.' });
      return;
    }
    // If anggota_ids was explicitly sent during create, sync group members too
    if (anggotaIds && anggotaIds.length > 0) {
      db.prepare('DELETE FROM ANGGOTA_KELOMPOK WHERE kelompok_id = ?').run(targetKelompokId);
      const insAnggota = db.prepare('INSERT OR IGNORE INTO ANGGOTA_KELOMPOK (kelompok_id, mahasiswa_id) VALUES (?, ?)');
      for (const mId of anggotaIds) {
        insAnggota.run(targetKelompokId, mId);
      }
    }
  }

  const insJadwal = db
    .prepare(`
      INSERT INTO JADWAL_PRESENTASI (kelompok_id, materi, tanggal, waktu_mulai, waktu_selesai, status, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(targetKelompokId, materi, tanggal, waktuMulai, waktuSelesai, status, keterangan);

  const jadwalId = Number(insJadwal.lastInsertRowid);
  syncNotificationsForJadwal(jadwalId);

  const created = db
    .prepare(`
      SELECT jp.jadwal_id, jp.kelompok_id, jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai,
             jp.status, jp.keterangan,
             k.nama_kelompok,
             mk.mata_kuliah_id, mk.nama_mata_kuliah, mk.kode_mata_kuliah
      FROM JADWAL_PRESENTASI jp
      JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
      JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
      WHERE jp.jadwal_id = ?
    `)
    .get(jadwalId) as unknown as RawJadwalRow;

  res.status(201).json(hydrateJadwalList([created])[0]);
});

app.put('/api/jadwal/:id', requireAdmin, (req, res) => {
  const jadwalId = Number(req.params.id);
  if (!Number.isInteger(jadwalId)) {
    res.status(400).json({ error: 'ID jadwal tidak valid.' });
    return;
  }

  const existing = db.prepare('SELECT jadwal_id, kelompok_id FROM JADWAL_PRESENTASI WHERE jadwal_id = ?').get(jadwalId) as
    | { jadwal_id: number; kelompok_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
    return;
  }

  const kelompokId = req.body?.kelompok_id ? Number(req.body.kelompok_id) : existing.kelompok_id;
  const materi = typeof req.body?.materi === 'string' ? req.body.materi.trim() : '';
  const tanggal = typeof req.body?.tanggal === 'string' ? req.body.tanggal.trim() : '';
  const waktuMulai = typeof req.body?.waktu_mulai === 'string' ? req.body.waktu_mulai.trim() : '';
  const waktuSelesai = typeof req.body?.waktu_selesai === 'string' ? req.body.waktu_selesai.trim() : '';
  const status = req.body?.status === 'Selesai' ? 'Selesai' : 'Belum';
  const keterangan = typeof req.body?.keterangan === 'string' ? req.body.keterangan.trim() : '';
  const anggotaIds: number[] | null = Array.isArray(req.body?.anggota_ids)
    ? Array.from(new Set((req.body.anggota_ids as unknown[]).map(Number).filter(Number.isInteger)))
    : null;

  if (!materi || !tanggal || !waktuMulai || !waktuSelesai) {
    res.status(400).json({ error: 'Materi, tanggal, waktu mulai, dan waktu selesai wajib diisi.' });
    return;
  }

  if (anggotaIds !== null) {
    if (anggotaIds.length === 0) {
      res.status(400).json({ error: 'Setiap kelompok wajib memiliki minimal satu anggota mahasiswa.' });
      return;
    }
    db.prepare('DELETE FROM ANGGOTA_KELOMPOK WHERE kelompok_id = ?').run(kelompokId);
    const insAnggota = db.prepare('INSERT OR IGNORE INTO ANGGOTA_KELOMPOK (kelompok_id, mahasiswa_id) VALUES (?, ?)');
    for (const mId of anggotaIds) {
      insAnggota.run(kelompokId, mId);
    }
  }

  db.prepare(`
    UPDATE JADWAL_PRESENTASI
    SET kelompok_id = ?, materi = ?, tanggal = ?, waktu_mulai = ?, waktu_selesai = ?, status = ?, keterangan = ?
    WHERE jadwal_id = ?
  `).run(kelompokId, materi, tanggal, waktuMulai, waktuSelesai, status, keterangan, jadwalId);

  syncNotificationsForJadwal(jadwalId);

  const updated = db
    .prepare(`
      SELECT jp.jadwal_id, jp.kelompok_id, jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai,
             jp.status, jp.keterangan,
             k.nama_kelompok,
             mk.mata_kuliah_id, mk.nama_mata_kuliah, mk.kode_mata_kuliah
      FROM JADWAL_PRESENTASI jp
      JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
      JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
      WHERE jp.jadwal_id = ?
    `)
    .get(jadwalId) as unknown as RawJadwalRow;

  res.json(hydrateJadwalList([updated])[0]);
});

app.patch('/api/jadwal/:id/status', requireAdmin, (req, res) => {
  const jadwalId = Number(req.params.id);
  const status = req.body?.status === 'Selesai' ? 'Selesai' : req.body?.status === 'Belum' ? 'Belum' : null;
  if (!Number.isInteger(jadwalId) || !status) {
    res.status(400).json({ error: 'ID jadwal atau status tidak valid.' });
    return;
  }

  const upd = db.prepare('UPDATE JADWAL_PRESENTASI SET status = ? WHERE jadwal_id = ?').run(status, jadwalId);
  if (upd.changes === 0) {
    res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
    return;
  }

  syncNotificationsForJadwal(jadwalId);
  res.json({ ok: true, jadwal_id: jadwalId, status });
});

app.delete('/api/jadwal/:id', requireAdmin, (req, res) => {
  const jadwalId = Number(req.params.id);
  if (!Number.isInteger(jadwalId)) {
    res.status(400).json({ error: 'ID jadwal tidak valid.' });
    return;
  }
  const del = db.prepare('DELETE FROM JADWAL_PRESENTASI WHERE jadwal_id = ?').run(jadwalId);
  if (del.changes === 0) {
    res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
    return;
  }
  res.json({ ok: true });
});

// ================= NOTIFIKASI =================
app.get('/api/notifikasi', requireAuth, (req: AuthedRequest, res) => {
  const auth = req.auth!;
  let targetMahasiswaId: number | null = auth.mahasiswa_id;

  if (auth.role === 'admin') {
    targetMahasiswaId = req.query.mahasiswa_id ? Number(req.query.mahasiswa_id) : null;
  } else if (req.query.mahasiswa_id && Number(req.query.mahasiswa_id) !== auth.mahasiswa_id) {
    targetMahasiswaId = auth.mahasiswa_id;
  }

  const baseQuery = `
    SELECT n.notifikasi_id, n.mahasiswa_id, n.jadwal_id, n.waktu_kirim, n.jenis_pengingat, n.status_kirim,
           n.judul, n.pesan, n.ruang, n.anggota_ringkas, n.is_read_admin, n.is_demo,
           m.nama as nama_mahasiswa, m.nim,
           jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai, jp.status as status_presentasi,
           k.nama_kelompok, mk.nama_mata_kuliah, mk.kode_mata_kuliah
    FROM NOTIFIKASI n
    JOIN MAHASISWA m ON m.mahasiswa_id = n.mahasiswa_id
    JOIN JADWAL_PRESENTASI jp ON jp.jadwal_id = n.jadwal_id
    JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
    JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
  `;

  const sortClause = `
    ORDER BY
      CASE n.status_kirim
        WHEN 'Terkirim' THEN 1
        WHEN 'Dibaca' THEN 2
        WHEN 'Terjadwal' THEN 3
        ELSE 4
      END ASC,
      n.waktu_kirim DESC,
      n.notifikasi_id DESC
  `;

  if (auth.role === 'mahasiswa' || (targetMahasiswaId && Number.isInteger(targetMahasiswaId))) {
    const rows = db
      .prepare(`${baseQuery} WHERE n.mahasiswa_id = ? ${sortClause}`)
      .all(targetMahasiswaId) as Array<Record<string, unknown>>;

    const mapped = rows.map((r) => ({
      ...r,
      is_read: r.status_kirim === 'Dibaca',
    }));
    res.json(mapped);
    return;
  }

  // Admin sees all class notifications, deduplicated per (jadwal_id, jenis_pengingat, is_demo)
  const adminRows = db
    .prepare(`
      SELECT MIN(n.notifikasi_id) as notifikasi_id,
             MIN(n.mahasiswa_id) as mahasiswa_id,
             n.jadwal_id,
             MAX(n.waktu_kirim) as waktu_kirim,
             n.jenis_pengingat,
             CASE
               WHEN MAX(CASE WHEN n.status_kirim = 'Terkirim' THEN 1 ELSE 0 END) = 1 THEN
                 CASE WHEN MIN(n.is_read_admin) = 1 THEN 'Dibaca' ELSE 'Terkirim' END
               WHEN MAX(CASE WHEN n.status_kirim = 'Dibaca' THEN 1 ELSE 0 END) = 1 THEN
                 CASE WHEN MIN(n.is_read_admin) = 1 THEN 'Dibaca' ELSE 'Terkirim' END
               WHEN MAX(CASE WHEN n.status_kirim = 'Terjadwal' THEN 1 ELSE 0 END) = 1 THEN 'Terjadwal'
               ELSE 'Dibatalkan'
             END as status_kirim,
             MAX(n.judul) as judul,
             MAX(n.pesan) as pesan,
             MAX(n.ruang) as ruang,
             MAX(n.anggota_ringkas) as anggota_ringkas,
             MIN(n.is_read_admin) as is_read_admin,
             n.is_demo,
             COUNT(DISTINCT n.mahasiswa_id) as jumlah_penerima,
             MAX(n.anggota_ringkas) as nama_mahasiswa,
             '' as nim,
             jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai, jp.status as status_presentasi,
             k.nama_kelompok, mk.nama_mata_kuliah, mk.kode_mata_kuliah
      FROM NOTIFIKASI n
      JOIN JADWAL_PRESENTASI jp ON jp.jadwal_id = n.jadwal_id
      JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
      JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
      GROUP BY n.jadwal_id, n.jenis_pengingat, n.is_demo
      ORDER BY
        CASE status_kirim
          WHEN 'Terkirim' THEN 1
          WHEN 'Dibaca' THEN 2
          WHEN 'Terjadwal' THEN 3
          ELSE 4
        END ASC,
        waktu_kirim DESC,
        notifikasi_id DESC
      LIMIT 100
    `)
    .all() as Array<Record<string, unknown>>;

  const mapped = adminRows.map((r) => ({
    ...r,
    is_read: r.status_kirim === 'Dibaca' || r.is_read_admin === 1,
  }));
  res.json(mapped);
});

app.post('/api/notifikasi/pengaturan', requireAuth, (req: AuthedRequest, res) => {
  const auth = req.auth!;
  const mahasiswaId = auth.role === 'mahasiswa' ? auth.mahasiswa_id : Number(req.body?.mahasiswa_id);
  if (!mahasiswaId || !Number.isInteger(mahasiswaId)) {
    res.status(400).json({ error: 'Identitas mahasiswa diperlukan untuk menyimpan pengaturan pengingat.' });
    return;
  }

  const rawOffsets = Array.isArray(req.body?.offsets) ? req.body.offsets : [];
  const cleanOffsets: Array<{ label: string; minutesBefore: number }> = [];
  for (const item of rawOffsets) {
    if (
      item &&
      typeof item.label === 'string' &&
      item.label.trim() &&
      typeof item.minutesBefore === 'number' &&
      item.minutesBefore >= 0 &&
      item.minutesBefore <= 60 * 24 * 14
    ) {
      cleanOffsets.push({ label: item.label.trim(), minutesBefore: Math.round(item.minutesBefore) });
    }
  }

  syncStudentReminderSettings(mahasiswaId, cleanOffsets);
  res.json({ ok: true, count: cleanOffsets.length });
});

app.post('/api/notifikasi/cek-jatuh-tempo', requireAuth, (req: AuthedRequest, res) => {
  const auth = req.auth!;
  const nowIso = new Date().toISOString();

  if (auth.role === 'admin') {
    const due = db
      .prepare(`
        SELECT MIN(n.notifikasi_id) as notifikasi_id,
               n.jadwal_id,
               MAX(n.waktu_kirim) as waktu_kirim,
               n.jenis_pengingat,
               MAX(n.judul) as judul,
               MAX(n.pesan) as pesan,
               MAX(n.ruang) as ruang,
               MAX(n.anggota_ringkas) as anggota_ringkas,
               jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai,
               k.nama_kelompok, mk.nama_mata_kuliah
        FROM NOTIFIKASI n
        JOIN JADWAL_PRESENTASI jp ON jp.jadwal_id = n.jadwal_id
        JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
        JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
        WHERE n.status_kirim = 'Terjadwal'
          AND jp.status = 'Belum'
          AND n.waktu_kirim <= ?
        GROUP BY n.jadwal_id, n.jenis_pengingat, n.is_demo
      `)
      .all(nowIso) as Array<Record<string, unknown>>;

    if (due.length > 0) {
      db.prepare(`
        UPDATE NOTIFIKASI
        SET status_kirim = 'Terkirim', is_read_admin = 0
        WHERE status_kirim = 'Terjadwal'
          AND waktu_kirim <= ?
          AND EXISTS (SELECT 1 FROM JADWAL_PRESENTASI jp WHERE jp.jadwal_id = NOTIFIKASI.jadwal_id AND jp.status = 'Belum')
      `).run(nowIso);
    }

    res.json({ due });
    return;
  }

  if (!auth.mahasiswa_id) {
    res.json({ due: [] });
    return;
  }

  const due = db
    .prepare(`
      SELECT n.notifikasi_id, n.jadwal_id, n.waktu_kirim, n.jenis_pengingat,
             n.judul, n.pesan, n.ruang, n.anggota_ringkas,
             jp.materi, jp.tanggal, jp.waktu_mulai, jp.waktu_selesai,
             k.nama_kelompok, mk.nama_mata_kuliah
      FROM NOTIFIKASI n
      JOIN JADWAL_PRESENTASI jp ON jp.jadwal_id = n.jadwal_id
      JOIN KELOMPOK k ON k.kelompok_id = jp.kelompok_id
      JOIN MATA_KULIAH mk ON mk.mata_kuliah_id = k.mata_kuliah_id
      WHERE n.mahasiswa_id = ?
        AND n.status_kirim = 'Terjadwal'
        AND jp.status = 'Belum'
        AND n.waktu_kirim <= ?
    `)
    .all(auth.mahasiswa_id, nowIso) as Array<{ notifikasi_id: number } & Record<string, unknown>>;

  if (due.length > 0) {
    const upd = db.prepare("UPDATE NOTIFIKASI SET status_kirim = 'Terkirim' WHERE notifikasi_id = ?");
    for (const d of due) {
      upd.run(d.notifikasi_id);
    }
  }

  res.json({ due });
});

app.post('/api/notifikasi/tandai-semua-dibaca', requireAuth, (req: AuthedRequest, res) => {
  const auth = req.auth!;
  if (auth.role === 'admin') {
    const info = db
      .prepare("UPDATE NOTIFIKASI SET is_read_admin = 1 WHERE status_kirim IN ('Terkirim', 'Dibaca')")
      .run();
    res.json({ ok: true, updated: info.changes });
    return;
  }

  if (!auth.mahasiswa_id) {
    res.json({ ok: true, updated: 0 });
    return;
  }

  const info = db
    .prepare("UPDATE NOTIFIKASI SET status_kirim = 'Dibaca' WHERE mahasiswa_id = ? AND status_kirim = 'Terkirim'")
    .run(auth.mahasiswa_id);
  res.json({ ok: true, updated: info.changes });
});

app.patch('/api/notifikasi/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const notifId = Number(req.params.id);
  const status = req.body?.status_kirim;
  if (!Number.isInteger(notifId) || (status !== 'Terkirim' && status !== 'Dibaca')) {
    res.status(400).json({ error: 'Parameter notifikasi tidak valid.' });
    return;
  }

  const row = db
    .prepare('SELECT mahasiswa_id, jadwal_id, jenis_pengingat, is_demo FROM NOTIFIKASI WHERE notifikasi_id = ?')
    .get(notifId) as
    | { mahasiswa_id: number; jadwal_id: number; jenis_pengingat: string; is_demo: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
    return;
  }

  if (req.auth!.role === 'admin') {
    const readFlag = status === 'Dibaca' ? 1 : 0;
    db.prepare(
      'UPDATE NOTIFIKASI SET is_read_admin = ? WHERE jadwal_id = ? AND jenis_pengingat = ? AND is_demo = ?'
    ).run(readFlag, row.jadwal_id, row.jenis_pengingat, row.is_demo);
    res.json({ ok: true });
    return;
  }

  if (row.mahasiswa_id !== req.auth!.mahasiswa_id) {
    res.status(403).json({ error: 'Akses ditolak.' });
    return;
  }

  db.prepare('UPDATE NOTIFIKASI SET status_kirim = ? WHERE notifikasi_id = ?').run(status, notifId);
  res.json({ ok: true });
});

// ================= VITE / STATIC SERVING =================
async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const distDir = path.resolve(process.cwd(), 'dist');

  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`PRESENTA server berjalan pada http://0.0.0.0:${port}`);
  });
}

startServer();
