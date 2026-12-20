import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const revokedTokens = new Map<string, number>();

function hashTokenForRevocation(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [key, exp] of revokedTokens.entries()) {
    if (now > exp) {
      revokedTokens.delete(key);
    }
  }
}

export function revokeAuthToken(token: string): void {
  if (!token) return;
  pruneRevokedTokens();
  let exp = Date.now() + TOKEN_TTL_MS;
  const parts = token.split('.');
  if (parts.length === 2 && parts[0]) {
    try {
      const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as { exp?: number };
      if (typeof parsed.exp === 'number' && parsed.exp > Date.now()) {
        exp = parsed.exp;
      }
    } catch {
      // keep default ttl
    }
  }
  revokedTokens.set(hashTokenForRevocation(token), exp);
}

export interface AuthContext {
  user_id: number;
  username: string;
  role: 'admin' | 'mahasiswa';
  mahasiswa_id: number | null;
  password_is_default?: number;
}

export interface AuthedRequest extends Request {
  auth?: AuthContext;
}

export function signAuthToken(payload: AuthContext): string {
  const data = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): AuthContext | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  const tokenHash = hashTokenForRevocation(token);
  const revokedExp = revokedTokens.get(tokenHash);
  if (revokedExp !== undefined) {
    if (Date.now() <= revokedExp) {
      return null;
    }
    revokedTokens.delete(tokenHash);
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthContext & {
      exp?: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (typeof parsed.user_id !== 'number' || (parsed.role !== 'admin' && parsed.role !== 'mahasiswa')) {
      return null;
    }

    // Re-verify active status in DB
    const userRow = db
      .prepare('SELECT user_id, username, role, is_active, password_is_default FROM USERS WHERE user_id = ?')
      .get(parsed.user_id) as
      | { user_id: number; username: string; role: 'admin' | 'mahasiswa'; is_active: number; password_is_default?: number }
      | undefined;

    if (!userRow || userRow.is_active !== 1) return null;

    let mahasiswaId: number | null = null;
    if (userRow.role === 'mahasiswa') {
      const mhs = db
        .prepare('SELECT mahasiswa_id FROM MAHASISWA WHERE user_id = ?')
        .get(userRow.user_id) as { mahasiswa_id: number } | undefined;
      mahasiswaId = mhs ? mhs.mahasiswa_id : null;
    }

    return {
      user_id: userRow.user_id,
      username: userRow.username,
      role: userRow.role,
      mahasiswa_id: mahasiswaId,
      password_is_default: userRow.password_is_default ?? 0,
    };
  } catch {
    return null;
  }
}

export function parseCookieToken(cookieHeader: string | undefined): string {
  if (!cookieHeader) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === 'presenta_session') {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

export function extractTokensFromRequest(req: Request): string[] {
  const tokens: string[] = [];
  const header = req.headers.authorization || '';
  const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (bearerToken) tokens.push(bearerToken);
  const cookieToken = parseCookieToken(req.headers.cookie);
  if (cookieToken && cookieToken !== bearerToken) tokens.push(cookieToken);
  return tokens;
}

function verifyCookieCsrf(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'PRESENTA-SPA') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const cookieToken = bearerToken ? '' : parseCookieToken(req.headers.cookie);
  const token = bearerToken || cookieToken;

  if (!bearerToken && cookieToken && !verifyCookieCsrf(req)) {
    res.status(403).json({ error: 'Permintaan lintas sumber ditolak.' });
    return;
  }

  const ctx = verifyAuthToken(token);
  if (!ctx) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
    return;
  }
  req.auth = ctx;
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.auth || req.auth.role !== 'admin') {
      res.status(403).json({
        error: 'Akses ditolak. Hanya Sekretaris Kelas (Admin) yang dapat mengelola data jadwal.',
      });
      return;
    }
    next();
  });
}
