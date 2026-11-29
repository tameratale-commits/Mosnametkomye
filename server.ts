import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  db,
  generateRandomHex,
  getCurrentMonthString,
  hashSecret,
  hashToken,
  verifySecret,
} from './server/db.ts';

dotenv.config();

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const CABINET_SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const DEFAULT_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

interface SessionUser {
  role: 'mayor' | 'cabinet' | 'employee';
  seatNumber: number | null;
  bureauId: number | null;
  employeeCodeId: number | null;
  labelAm: string;
  labelOm: string;
  labelEn: string;
}

interface AuthedRequest extends Request {
  user?: SessionUser;
  tokenHash?: string;
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getEnvMayorPasscode(): string {
  return (process.env.MAYOR_ADMIN_PASSCODE || '').trim();
}

function isSystemInitialized(): boolean {
  const envPass = getEnvMayorPasscode();
  if (envPass.length > 0) return true;
  const row = db.prepare('SELECT id FROM auth_config WHERE id = 1').get() as { id: number } | undefined;
  return Boolean(row);
}

function verifyMayorCode(candidateRaw: string): boolean {
  const candidate = candidateRaw.trim();
  if (!candidate) return false;
  const envPass = getEnvMayorPasscode();
  if (envPass.length > 0) {
    return constantTimeCompareStrings(candidate, envPass);
  }
  const row = db.prepare('SELECT mayor_code_hash FROM auth_config WHERE id = 1').get() as
    | { mayor_code_hash: string }
    | undefined;
  if (!row) return false;
  return verifySecret(candidate, row.mayor_code_hash);
}

interface CabinetVerifyResult {
  seatNumber: number;
  titleAm: string;
  titleOm: string;
  titleEn: string;
  holderName: string;
}

function verifyCabinetCode(
  candidateRaw: string,
  cabinetSeatRaw?: number
): { match: CabinetVerifyResult | null; ambiguous: boolean } {
  const trimmed = candidateRaw.trim();
  if (!trimmed) return { match: null, ambiguous: false };

  if (cabinetSeatRaw !== undefined && Number.isInteger(cabinetSeatRaw) && cabinetSeatRaw >= 1 && cabinetSeatRaw <= 10) {
    const row = db
      .prepare(
        'SELECT seat_number, title_am, title_om, title_en, holder_name, code_hash, has_custom_password FROM cabinet_members WHERE seat_number = ?'
      )
      .get(cabinetSeatRaw) as
      | {
          seat_number: number;
          title_am: string;
          title_om: string;
          title_en: string;
          holder_name: string;
          code_hash: string;
          has_custom_password: number;
        }
      | undefined;
    if (row && row.code_hash) {
      const candidateToVerify = row.has_custom_password ? trimmed : trimmed.toUpperCase();
      if (verifySecret(candidateToVerify, row.code_hash)) {
        return {
          match: {
            seatNumber: row.seat_number,
            titleAm: row.title_am,
            titleOm: row.title_om || row.title_en,
            titleEn: row.title_en,
            holderName: row.holder_name,
          },
          ambiguous: false,
        };
      }
    }
    return { match: null, ambiguous: false };
  }

  const upperCandidate = trimmed.toUpperCase();
  const match = upperCandidate.match(/^SHS-CAB-(\d{2})-[A-Z0-9]{4,12}$/);
  if (match) {
    const seatNum = Number(match[1]);
    if (seatNum >= 1 && seatNum <= 10) {
      const row = db
        .prepare(
          'SELECT seat_number, title_am, title_om, title_en, holder_name, code_hash, has_custom_password FROM cabinet_members WHERE seat_number = ?'
        )
        .get(seatNum) as
        | {
            seat_number: number;
            title_am: string;
            title_om: string;
            title_en: string;
            holder_name: string;
            code_hash: string;
            has_custom_password: number;
          }
        | undefined;
      if (row && row.code_hash && !row.has_custom_password && verifySecret(upperCandidate, row.code_hash)) {
        return {
          match: {
            seatNumber: row.seat_number,
            titleAm: row.title_am,
            titleOm: row.title_om || row.title_en,
            titleEn: row.title_en,
            holderName: row.holder_name,
          },
          ambiguous: false,
        };
      }
    }
  }

  const customRows = db
    .prepare(
      `SELECT seat_number, title_am, title_om, title_en, holder_name, code_hash
       FROM cabinet_members
       WHERE has_custom_password = 1 AND code_hash != ''`
    )
    .all() as Array<{
    seat_number: number;
    title_am: string;
    title_om: string;
    title_en: string;
    holder_name: string;
    code_hash: string;
  }>;

  const matches: CabinetVerifyResult[] = [];
  for (const row of customRows) {
    if (verifySecret(trimmed, row.code_hash)) {
      matches.push({
        seatNumber: row.seat_number,
        titleAm: row.title_am,
        titleOm: row.title_om || row.title_en,
        titleEn: row.title_en,
        holderName: row.holder_name,
      });
      if (matches.length > 1) {
        return { match: null, ambiguous: true };
      }
    }
  }

  return { match: matches[0] || null, ambiguous: false };
}

interface EmployeeVerifyResult {
  employeeCodeId: number;
  bureauId: number;
  bureauCode: string;
  bureauNameAm: string;
  bureauNameOm: string;
  bureauNameEn: string;
  employeeIndex: number;
  employeeTag: string;
}

function verifyEmployeeCode(
  candidateRaw: string,
  employeeIdRaw?: string
): { match: EmployeeVerifyResult | null; ambiguous: boolean } {
  const trimmedRaw = candidateRaw.trim();
  if (!trimmedRaw) return { match: null, ambiguous: false };

  // 1. If explicit Employee ID is provided (e.g., SHS-LND-001), verify directly in O(1)
  if (employeeIdRaw && employeeIdRaw.trim()) {
    const idMatch = employeeIdRaw.trim().toUpperCase().match(/^SHS-([A-Z0-9]{2,10})-(\d{1,4})$/);
    if (!idMatch) return { match: null, ambiguous: false };
    const bureauCode = idMatch[1];
    const employeeIndex = Number(idMatch[2]);
    if (bureauCode === 'CAB' || !Number.isInteger(employeeIndex) || employeeIndex <= 0) {
      return { match: null, ambiguous: false };
    }
    const row = db
      .prepare(
        `SELECT ec.id as employee_code_id, ec.code_hash, ec.has_custom_password, ec.bureau_id, ec.employee_index,
                b.code as bureau_code, b.name_am as bureau_name_am, b.name_om as bureau_name_om, b.name_en as bureau_name_en
         FROM employee_codes ec
         JOIN bureaus b ON b.id = ec.bureau_id
         WHERE b.code = ? AND ec.employee_index = ? AND ec.is_active = 1`
      )
      .get(bureauCode, employeeIndex) as
      | {
          employee_code_id: number;
          code_hash: string;
          has_custom_password: number;
          bureau_id: number;
          employee_index: number;
          bureau_code: string;
          bureau_name_am: string;
          bureau_name_om: string;
          bureau_name_en: string;
        }
      | undefined;

    if (!row) return { match: null, ambiguous: false };
    const candidateToVerify = row.has_custom_password ? trimmedRaw : trimmedRaw.toUpperCase();
    if (!verifySecret(candidateToVerify, row.code_hash)) return { match: null, ambiguous: false };

    return {
      match: {
        employeeCodeId: row.employee_code_id,
        bureauId: row.bureau_id,
        bureauCode: row.bureau_code,
        bureauNameAm: row.bureau_name_am,
        bureauNameOm: row.bureau_name_om || row.bureau_name_en,
        bureauNameEn: row.bureau_name_en,
        employeeIndex: row.employee_index,
        employeeTag: `SHS-${row.bureau_code}-${String(row.employee_index).padStart(3, '0')}`,
      },
      ambiguous: false,
    };
  }

  // 2. Check initial generated employee code format (SHS-CODE-001-HEX)
  const upperCandidate = trimmedRaw.toUpperCase();
  const formatMatch = upperCandidate.match(/^SHS-([A-Z0-9]{2,10})-(\d{1,4})-[A-Z0-9]{4,12}$/);
  if (formatMatch && formatMatch[1] !== 'CAB') {
    const bureauCode = formatMatch[1];
    const employeeIndex = Number(formatMatch[2]);
    if (Number.isInteger(employeeIndex) && employeeIndex > 0) {
      const row = db
        .prepare(
          `SELECT ec.id as employee_code_id, ec.code_hash, ec.has_custom_password, ec.bureau_id, ec.employee_index,
                  b.code as bureau_code, b.name_am as bureau_name_am, b.name_om as bureau_name_om, b.name_en as bureau_name_en
           FROM employee_codes ec
           JOIN bureaus b ON b.id = ec.bureau_id
           WHERE b.code = ? AND ec.employee_index = ? AND ec.is_active = 1`
        )
        .get(bureauCode, employeeIndex) as
        | {
            employee_code_id: number;
            code_hash: string;
            has_custom_password: number;
            bureau_id: number;
            employee_index: number;
            bureau_code: string;
            bureau_name_am: string;
            bureau_name_om: string;
            bureau_name_en: string;
          }
        | undefined;

      if (row && !row.has_custom_password && verifySecret(upperCandidate, row.code_hash)) {
        return {
          match: {
            employeeCodeId: row.employee_code_id,
            bureauId: row.bureau_id,
            bureauCode: row.bureau_code,
            bureauNameAm: row.bureau_name_am,
            bureauNameOm: row.bureau_name_om || row.bureau_name_en,
            bureauNameEn: row.bureau_name_en,
            employeeIndex: row.employee_index,
            employeeTag: `SHS-${row.bureau_code}-${String(row.employee_index).padStart(3, '0')}`,
          },
          ambiguous: false,
        };
      }
    }
  }

  // 3. Fallback: check employees who set a custom password (case-sensitive)
  const customRows = db
    .prepare(
      `SELECT ec.id as employee_code_id, ec.code_hash, ec.bureau_id, ec.employee_index,
              b.code as bureau_code, b.name_am as bureau_name_am, b.name_om as bureau_name_om, b.name_en as bureau_name_en
       FROM employee_codes ec
       JOIN bureaus b ON b.id = ec.bureau_id
       WHERE ec.is_active = 1 AND ec.has_custom_password = 1
       LIMIT 500`
    )
    .all() as Array<{
    employee_code_id: number;
    code_hash: string;
    bureau_id: number;
    employee_index: number;
    bureau_code: string;
    bureau_name_am: string;
    bureau_name_om: string;
    bureau_name_en: string;
  }>;

  const matches: EmployeeVerifyResult[] = [];
  for (const row of customRows) {
    if (verifySecret(trimmedRaw, row.code_hash)) {
      matches.push({
        employeeCodeId: row.employee_code_id,
        bureauId: row.bureau_id,
        bureauCode: row.bureau_code,
        bureauNameAm: row.bureau_name_am,
        bureauNameOm: row.bureau_name_om || row.bureau_name_en,
        bureauNameEn: row.bureau_name_en,
        employeeIndex: row.employee_index,
        employeeTag: `SHS-${row.bureau_code}-${String(row.employee_index).padStart(3, '0')}`,
      });
      if (matches.length > 1) {
        return { match: null, ambiguous: true };
      }
    }
  }

  return { match: matches[0] || null, ambiguous: false };
}

function createSession(user: SessionUser): string {
  const rawToken =
    crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(crypto.randomBytes(32))
      .digest('hex') +
    '.' +
    crypto.randomBytes(16).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const ttlMs = user.role === 'cabinet' ? CABINET_SESSION_TTL_MS : DEFAULT_SESSION_TTL_MS;
  const expires = new Date(now.getTime() + ttlMs).toISOString();
  const nowIso = now.toISOString();

  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowIso);
  db.prepare(
    `INSERT INTO sessions (token_hash, role, seat_number, bureau_id, employee_code_id, label_am, label_om, label_en, expires_at, last_activity_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    tokenHash,
    user.role,
    user.seatNumber,
    user.bureauId,
    user.employeeCodeId,
    user.labelAm,
    user.labelOm,
    user.labelEn,
    expires,
    nowIso,
    nowIso
  );

  return rawToken;
}

function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT role, seat_number, bureau_id, employee_code_id, label_am, label_om, label_en, expires_at, last_activity_at, created_at
       FROM sessions WHERE token_hash = ?`
    )
    .get(tokenHash) as
    | {
        role: 'mayor' | 'cabinet' | 'employee';
        seat_number: number | null;
        bureau_id: number | null;
        employee_code_id: number | null;
        label_am: string;
        label_om: string;
        label_en: string;
        expires_at: string;
        last_activity_at: string;
        created_at: string;
      }
    | undefined;

  const nowMs = Date.now();
  const expiredByExpiresAt = !row || new Date(row.expires_at).getTime() <= nowMs;
  const cabinetLastActiveIso = row ? row.last_activity_at || row.created_at : '';
  const cabinetLastActiveMs = cabinetLastActiveIso ? new Date(cabinetLastActiveIso).getTime() : 0;
  const expiredByCabinetInactivity =
    Boolean(row && row.role === 'cabinet') &&
    (!Number.isFinite(cabinetLastActiveMs) || nowMs - cabinetLastActiveMs >= CABINET_SESSION_TTL_MS);

  if (!row || expiredByExpiresAt || expiredByCabinetInactivity) {
    if (row) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    }
    res.status(401).json({
      error: row?.role === 'cabinet' ? 'CABINET_SESSION_EXPIRED' : 'Session expired',
    });
    return;
  }

  if (row.role === 'cabinet' && req.path !== '/api/auth/logout') {
    const nowIso = new Date(nowMs).toISOString();
    const nextExpiresIso = new Date(nowMs + CABINET_SESSION_TTL_MS).toISOString();
    db.prepare('UPDATE sessions SET last_activity_at = ?, expires_at = ? WHERE token_hash = ?').run(
      nowIso,
      nextExpiresIso,
      tokenHash
    );
  }

  req.user = {
    role: row.role,
    seatNumber: row.seat_number,
    bureauId: row.bureau_id,
    employeeCodeId: row.employee_code_id,
    labelAm: row.label_am,
    labelOm: row.label_om || row.label_en,
    labelEn: row.label_en,
  };
  req.tokenHash = tokenHash;
  next();
}

function requireRole(roles: Array<'mayor' | 'cabinet' | 'employee'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
}

function generateEmployeeBatch(bureauId: number, bureauCode: string, count: number): Array<{
  employeeIndex: number;
  code: string;
  masked: string;
}> {
  const now = new Date().toISOString();
  const generated: Array<{ employeeIndex: number; code: string; masked: string }> = [];

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM employee_codes WHERE bureau_id = ?').run(bureauId);
    const insertCode = db.prepare(
      `INSERT INTO employee_codes (bureau_id, employee_index, code_hash, code_masked, is_active, submissions_count, created_at)
       VALUES (?, ?, ?, ?, 1, 0, ?)`
    );

    for (let i = 1; i <= count; i++) {
      const idxStr = String(i).padStart(3, '0');
      const suffix = generateRandomHex(3);
      const plainCode = `SHS-${bureauCode}-${idxStr}-${suffix}`;
      const masked = `SHS-${bureauCode}-${idxStr}-••••••`;
      const hashed = hashSecret(plainCode, 4096);
      insertCode.run(bureauId, i, hashed, masked, now);
      generated.push({ employeeIndex: i, code: plainCode, masked });
    }

    db.prepare('UPDATE bureaus SET employee_count = ?, updated_at = ? WHERE id = ?').run(count, now, bureauId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return generated;
}

function generateCabinetBatch(
  customTitles?: Array<{ seatNumber: number; holderName?: string; titleAm?: string; titleOm?: string; titleEn?: string }>
): Array<{
  seatNumber: number;
  titleAm: string;
  titleOm: string;
  titleEn: string;
  holderName: string;
  code: string;
  masked: string;
}> {
  const now = new Date().toISOString();
  const generated: Array<{
    seatNumber: number;
    titleAm: string;
    titleOm: string;
    titleEn: string;
    holderName: string;
    code: string;
    masked: string;
  }> = [];

  db.exec('BEGIN IMMEDIATE');
  try {
    for (let seat = 1; seat <= 10; seat++) {
      const existing = db
        .prepare('SELECT title_am, title_om, title_en, holder_name FROM cabinet_members WHERE seat_number = ?')
        .get(seat) as { title_am: string; title_om: string; title_en: string; holder_name: string } | undefined;

      const custom = customTitles?.find((c) => Number(c.seatNumber) === seat);
      const titleAm = (custom?.titleAm || existing?.title_am || `ካቢኔ ${String(seat).padStart(2, '0')}`).slice(0, 140);
      const titleOm = (custom?.titleOm || existing?.title_om || `Kaabinee ${String(seat).padStart(2, '0')}`).slice(0, 140);
      const titleEn = (custom?.titleEn || existing?.title_en || `Cabinet ${String(seat).padStart(2, '0')}`).slice(0, 140);
      const holderName = (custom?.holderName ?? existing?.holder_name ?? '').trim().slice(0, 100);

      const seatStr = String(seat).padStart(2, '0');
      const plainCode = `SHS-CAB-${seatStr}-${generateRandomHex(3)}`;
      const masked = `SHS-CAB-${seatStr}-••••••`;
      const hashed = hashSecret(plainCode, 4096);

      db.prepare(
        `UPDATE cabinet_members
         SET title_am = ?, title_om = ?, title_en = ?, holder_name = ?, code_hash = ?, code_prefix = ?, demo_code = ?, has_custom_password = 0, password_updated_at = NULL, updated_at = ?
         WHERE seat_number = ?`
      ).run(titleAm, titleOm, titleEn, holderName, hashed, masked, plainCode, now, seat);

      generated.push({
        seatNumber: seat,
        titleAm,
        titleOm,
        titleEn,
        holderName,
        code: plainCode,
        masked,
      });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return generated;
}

function pruneExpiredCabinetUnlocks(month: string): void {
  const nowMs = Date.now();
  const state = db
    .prepare('SELECT report_month, unlocked_at, last_accessed_at FROM monthly_vault_state WHERE report_month = ?')
    .get(month) as
    | { report_month: string; unlocked_at: string | null; last_accessed_at: string }
    | undefined;

  if (state) {
    const lastMs = new Date(state.last_accessed_at).getTime();
    if (!Number.isFinite(lastMs) || nowMs - lastMs >= CABINET_SESSION_TTL_MS) {
      const hasCab = db
        .prepare("SELECT COUNT(*) as cnt FROM monthly_unlocks WHERE report_month = ? AND signer_type = 'cabinet'")
        .get(month) as { cnt: number };
      if (hasCab.cnt > 0 || state.unlocked_at) {
        const nowIso = new Date(nowMs).toISOString();
        db.prepare("DELETE FROM monthly_unlocks WHERE report_month = ? AND signer_type = 'cabinet'").run(month);
        db.prepare('UPDATE monthly_vault_state SET unlocked_at = NULL, auto_locked_at = ? WHERE report_month = ?').run(
          nowIso,
          month
        );
      }
      return;
    }
  } else {
    // Backfill state row for legacy unlocked/partially unlocked months using newest cabinet verified_at
    const latest = db
      .prepare("SELECT MAX(verified_at) as max_dt FROM monthly_unlocks WHERE report_month = ? AND signer_type = 'cabinet'")
      .get(month) as { max_dt: string | null };
    if (latest?.max_dt) {
      const lastMs = new Date(latest.max_dt).getTime();
      if (!Number.isFinite(lastMs) || nowMs - lastMs >= CABINET_SESSION_TTL_MS) {
        const nowIso = new Date(nowMs).toISOString();
        db.prepare("DELETE FROM monthly_unlocks WHERE report_month = ? AND signer_type = 'cabinet'").run(month);
        db.prepare(
          'INSERT OR REPLACE INTO monthly_vault_state (report_month, unlocked_at, last_accessed_at, auto_locked_at) VALUES (?, NULL, ?, ?)'
        ).run(month, latest.max_dt, nowIso);
      } else {
        const rows = db
          .prepare('SELECT signer_type, seat_number FROM monthly_unlocks WHERE report_month = ?')
          .all(month) as Array<{ signer_type: string; seat_number: number }>;
        const mayorDone = rows.some((r) => r.signer_type === 'mayor' && r.seat_number === 0);
        const cabCount = rows.filter((r) => r.signer_type === 'cabinet').length;
        db.prepare(
          'INSERT OR IGNORE INTO monthly_vault_state (report_month, unlocked_at, last_accessed_at, auto_locked_at) VALUES (?, ?, ?, NULL)'
        ).run(month, mayorDone && cabCount === 10 ? latest.max_dt : null, latest.max_dt);
      }
    }
  }
}

function touchMonthVaultActivity(month: string, isNowUnlocked: boolean): void {
  const nowIso = new Date().toISOString();
  const existing = db
    .prepare('SELECT unlocked_at FROM monthly_vault_state WHERE report_month = ?')
    .get(month) as { unlocked_at: string | null } | undefined;

  if (!existing) {
    db.prepare(
      'INSERT INTO monthly_vault_state (report_month, unlocked_at, last_accessed_at, auto_locked_at) VALUES (?, ?, ?, NULL)'
    ).run(month, isNowUnlocked ? nowIso : null, nowIso);
    return;
  }

  db.prepare(
    `UPDATE monthly_vault_state
     SET last_accessed_at = ?,
         unlocked_at = ?,
         auto_locked_at = CASE WHEN ? = 1 THEN NULL ELSE auto_locked_at END
     WHERE report_month = ?`
  ).run(nowIso, isNowUnlocked ? existing.unlocked_at || nowIso : null, isNowUnlocked ? 1 : 0, month);
}

function getMonthUnlockProgress(month: string) {
  pruneExpiredCabinetUnlocks(month);

  const rows = db
    .prepare('SELECT signer_type, seat_number, verified_at FROM monthly_unlocks WHERE report_month = ?')
    .all(month) as Array<{ signer_type: 'mayor' | 'cabinet'; seat_number: number; verified_at: string }>;

  const mayorEntry = rows.find((r) => r.signer_type === 'mayor' && r.seat_number === 0);
  const cabinetEntries = rows
    .filter((r) => r.signer_type === 'cabinet' && r.seat_number >= 1 && r.seat_number <= 10)
    .sort((a, b) => a.seat_number - b.seat_number);

  const verifiedCabinetSeats = cabinetEntries.map((c) => c.seat_number);
  const mayorVerified = Boolean(mayorEntry);
  const verifiedCount = (mayorVerified ? 1 : 0) + verifiedCabinetSeats.length;
  const isUnlocked = mayorVerified && verifiedCabinetSeats.length === 10;

  const vaultState = db
    .prepare('SELECT unlocked_at, last_accessed_at, auto_locked_at FROM monthly_vault_state WHERE report_month = ?')
    .get(month) as { unlocked_at: string | null; last_accessed_at: string; auto_locked_at: string | null } | undefined;

  return {
    mayorVerified,
    mayorVerifiedAt: mayorEntry?.verified_at ?? null,
    verifiedCabinetSeats,
    cabinetVerifications: cabinetEntries,
    verifiedCount,
    totalRequired: 11,
    isUnlocked,
    autoLockedAfterInactivity: Boolean(!isUnlocked && vaultState?.auto_locked_at),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/system/status', (_req: Request, res: Response) => {
    const currentMonth = getCurrentMonthString();
    const bureauStats = db
      .prepare('SELECT COUNT(*) as bureauCount, COALESCE(SUM(employee_count), 0) as totalEmployees FROM bureaus')
      .get() as { bureauCount: number; totalEmployees: number };
    const activeCodes = db
      .prepare('SELECT COUNT(*) as cnt FROM employee_codes WHERE is_active = 1')
      .get() as { cnt: number };
    const reportCount = db
      .prepare('SELECT COUNT(*) as cnt FROM corruption_reports WHERE report_month = ?')
      .get(currentMonth) as { cnt: number };
    const allReportsCount = db
      .prepare('SELECT COUNT(*) as cnt FROM corruption_reports')
      .get() as { cnt: number };
    const cabinetReadyCount = db
      .prepare("SELECT COUNT(*) as cnt FROM cabinet_members WHERE code_hash != ''")
      .get() as { cnt: number };
    const pendingResets = db
      .prepare("SELECT COUNT(*) as cnt FROM password_reset_requests WHERE status = 'pending'")
      .get() as { cnt: number };

    const cabinetTestRows = db
      .prepare(
        `SELECT seat_number, title_am, title_om, title_en, holder_name, demo_code
         FROM cabinet_members
         WHERE demo_code != ''
         ORDER BY seat_number ASC`
      )
      .all() as Array<{
      seat_number: number;
      title_am: string;
      title_om: string;
      title_en: string;
      holder_name: string;
      demo_code: string;
    }>;

    res.json({
      initialized: isSystemInitialized(),
      envMayorConfigured: getEnvMayorPasscode().length > 0,
      cabinetCodesReady: cabinetReadyCount.cnt === 10,
      bureauCount: bureauStats.bureauCount,
      totalEmployees: bureauStats.totalEmployees,
      activeEmployeeCodesCount: activeCodes.cnt,
      currentMonth,
      reportCountCurrentMonth: reportCount.cnt,
      totalReportsAllTime: allReportsCount.cnt,
      pendingPasswordResets: pendingResets.cnt,
      currentMonthUnlockProgress: getMonthUnlockProgress(currentMonth),
      cabinetTestCodes: cabinetTestRows.map((c) => ({
        seatNumber: c.seat_number,
        titleAm: c.title_am,
        titleOm: c.title_om || c.title_en,
        titleEn: c.title_en,
        holderName: c.holder_name,
        code: c.demo_code,
      })),
    });
  });

  app.post('/api/auth/bootstrap', (req: Request, res: Response) => {
    if (isSystemInitialized()) {
      res.status(409).json({ error: 'System is already initialized' });
      return;
    }

    const mayorCode = typeof req.body?.mayorCode === 'string' ? req.body.mayorCode.trim() : '';
    if (mayorCode.length < 6 || mayorCode.length > 128) {
      res.status(400).json({ error: 'Mayor access code must be between 6 and 128 characters' });
      return;
    }

    const customCabinet = Array.isArray(req.body?.cabinetMembers) ? req.body.cabinetMembers : undefined;
    const now = new Date().toISOString();
    const hashedMayor = hashSecret(mayorCode, 16384);
    const hint = `${mayorCode.slice(0, 2)}••••${mayorCode.slice(-2)}`;

    try {
      db.exec('BEGIN IMMEDIATE');
      const existing = db.prepare('SELECT id FROM auth_config WHERE id = 1').get();
      if (existing) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'System is already initialized' });
        return;
      }
      db.prepare('INSERT INTO auth_config (id, mayor_code_hash, mayor_code_hint, claimed_at) VALUES (1, ?, ?, ?)').run(
        hashedMayor,
        hint,
        now
      );
      db.exec('COMMIT');
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      res.status(500).json({ error: 'Failed to initialize Mayor Office credentials' });
      return;
    }

    const cabinetCodes = generateCabinetBatch(customCabinet);

    const user: SessionUser = {
      role: 'mayor',
      seatNumber: 0,
      bureauId: null,
      employeeCodeId: null,
      labelAm: 'የከንቲባ ጽሕፈት ቤት (ዋና አስተዳዳሪ)',
      labelOm: "Waajjira Kantiibaa (Bulchaa Ol'aanaa)",
      labelEn: "Mayor's Office Administrator",
    };
    const token = createSession(user);

    res.status(201).json({
      token,
      user,
      cabinetCodes,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const accessCode = typeof req.body?.accessCode === 'string' ? req.body.accessCode.trim() : '';
    const employeeId = typeof req.body?.employeeId === 'string' ? req.body.employeeId.trim() : '';
    const cabinetSeat = req.body?.cabinetSeat !== undefined ? Number(req.body.cabinetSeat) : undefined;
    if (!accessCode || accessCode.length > 128) {
      res.status(400).json({ error: 'Valid access code is required' });
      return;
    }

    if (!employeeId && !cabinetSeat && verifyMayorCode(accessCode)) {
      const user: SessionUser = {
        role: 'mayor',
        seatNumber: 0,
        bureauId: null,
        employeeCodeId: null,
        labelAm: 'የከንቲባ ጽሕፈት ቤት (ዋና አስተዳዳሪ)',
        labelOm: "Waajjira Kantiibaa (Bulchaa Ol'aanaa)",
        labelEn: "Mayor's Office Administrator",
      };
      const token = createSession(user);
      res.json({ token, user });
      return;
    }

    if (!employeeId) {
      const { match: cabinetMatch, ambiguous: cabAmbiguous } = verifyCabinetCode(accessCode, cabinetSeat);
      if (cabAmbiguous) {
        res.status(409).json({
          error: 'CABINET_SEAT_REQUIRED',
          requiresCabinetSeat: true,
        });
        return;
      }
      if (cabinetMatch) {
        const user: SessionUser = {
          role: 'cabinet',
          seatNumber: cabinetMatch.seatNumber,
          bureauId: null,
          employeeCodeId: null,
          labelAm: cabinetMatch.holderName
            ? `${cabinetMatch.titleAm} (${cabinetMatch.holderName})`
            : cabinetMatch.titleAm,
          labelOm: cabinetMatch.holderName
            ? `${cabinetMatch.titleOm} (${cabinetMatch.holderName})`
            : cabinetMatch.titleOm,
          labelEn: cabinetMatch.holderName
            ? `${cabinetMatch.titleEn} (${cabinetMatch.holderName})`
            : cabinetMatch.titleEn,
        };
        const token = createSession(user);
        res.json({ token, user, sessionTimeoutMs: CABINET_SESSION_TTL_MS });
        return;
      }
    }

    const { match: employeeMatch, ambiguous } = verifyEmployeeCode(accessCode, employeeId);
    if (ambiguous) {
      res.status(409).json({
        error: 'EMPLOYEE_ID_REQUIRED',
        requiresEmployeeId: true,
      });
      return;
    }
    if (employeeMatch) {
      const idx = String(employeeMatch.employeeIndex).padStart(3, '0');
      const user: SessionUser = {
        role: 'employee',
        seatNumber: null,
        bureauId: employeeMatch.bureauId,
        employeeCodeId: employeeMatch.employeeCodeId,
        labelAm: `${employeeMatch.bureauNameAm} — ሰራተኛ #${idx}`,
        labelOm: `${employeeMatch.bureauNameOm} — Hojjetaa #${idx}`,
        labelEn: `${employeeMatch.bureauNameEn} — Employee #${idx}`,
      };
      const token = createSession(user);
      res.json({
        token,
        user: { ...user, employeeTag: employeeMatch.employeeTag },
        bureau: {
          id: employeeMatch.bureauId,
          code: employeeMatch.bureauCode,
          name_am: employeeMatch.bureauNameAm,
          name_om: employeeMatch.bureauNameOm,
          name_en: employeeMatch.bureauNameEn,
        },
      });
      return;
    }

    res.status(401).json({ error: 'Invalid access code' });
  });

  app.post(
    '/api/auth/change-password',
    authMiddleware,
    requireRole(['mayor', 'cabinet', 'employee']),
    (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

      if (!currentPassword) {
        res.status(400).json({ error: 'CURRENT_PASSWORD_REQUIRED' });
        return;
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'NEW_PASSWORD_LENGTH' });
        return;
      }

      const now = new Date().toISOString();

      if (user.role === 'mayor') {
        if (getEnvMayorPasscode().length > 0) {
          res.status(409).json({ error: 'ENV_MAYOR_PASSWORD_LOCKED' });
          return;
        }
        const row = db.prepare('SELECT mayor_code_hash FROM auth_config WHERE id = 1').get() as
          | { mayor_code_hash: string }
          | undefined;
        if (!row) {
          res.status(404).json({ error: 'Mayor credentials not initialized' });
          return;
        }
        if (!verifySecret(currentPassword, row.mayor_code_hash)) {
          res.status(401).json({ error: 'INVALID_CURRENT_PASSWORD' });
          return;
        }
        if (newPassword === currentPassword) {
          res.status(400).json({ error: 'SAME_PASSWORD' });
          return;
        }

        const newHash = hashSecret(newPassword, 16384);
        const hint = `${newPassword.slice(0, 2)}••••${newPassword.slice(-2)}`;

        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('UPDATE auth_config SET mayor_code_hash = ?, mayor_code_hint = ?, password_updated_at = ? WHERE id = 1').run(
            newHash,
            hint,
            now
          );
          if (req.tokenHash) {
            db.prepare("DELETE FROM sessions WHERE role = 'mayor' AND token_hash != ?").run(req.tokenHash);
          }
          db.exec('COMMIT');
        } catch {
          db.exec('ROLLBACK');
          res.status(500).json({ error: 'Failed to update password' });
          return;
        }

        res.json({
          ok: true,
          role: 'mayor',
          updatedAt: now,
        });
        return;
      }

      if (user.role === 'cabinet') {
        if (!user.seatNumber || user.seatNumber < 1 || user.seatNumber > 10) {
          res.status(403).json({ error: 'Cabinet seat context missing' });
          return;
        }
        const row = db
          .prepare('SELECT seat_number, code_hash, has_custom_password FROM cabinet_members WHERE seat_number = ?')
          .get(user.seatNumber) as
          | { seat_number: number; code_hash: string; has_custom_password: number }
          | undefined;
        if (!row || !row.code_hash) {
          res.status(404).json({ error: 'Cabinet account not found' });
          return;
        }

        const candidateCurrent = row.has_custom_password ? currentPassword : currentPassword.toUpperCase();
        if (!verifySecret(candidateCurrent, row.code_hash)) {
          res.status(401).json({ error: 'INVALID_CURRENT_PASSWORD' });
          return;
        }
        if (newPassword === currentPassword || (!row.has_custom_password && newPassword.toUpperCase() === candidateCurrent)) {
          res.status(400).json({ error: 'SAME_PASSWORD' });
          return;
        }

        const newHash = hashSecret(newPassword, 4096);
        const seatStr = String(row.seat_number).padStart(2, '0');
        const updatedMasked = `SHS-CAB-${seatStr}-••••••`;

        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare(
            `UPDATE cabinet_members
             SET code_hash = ?, code_prefix = ?, demo_code = '', has_custom_password = 1, password_updated_at = ?, updated_at = ?
             WHERE seat_number = ?`
          ).run(newHash, updatedMasked, now, now, row.seat_number);

          if (req.tokenHash) {
            db.prepare("DELETE FROM sessions WHERE role = 'cabinet' AND seat_number = ? AND token_hash != ?").run(
              row.seat_number,
              req.tokenHash
            );
          }
          db.exec('COMMIT');
        } catch {
          db.exec('ROLLBACK');
          res.status(500).json({ error: 'Failed to update password' });
          return;
        }

        res.json({
          ok: true,
          role: 'cabinet',
          seatNumber: row.seat_number,
          seatTag: `SHS-CAB-${seatStr}`,
          updatedAt: now,
        });
        return;
      }

      if (!user.employeeCodeId) {
        res.status(403).json({ error: 'Employee credential record missing' });
        return;
      }

      const row = db
        .prepare(
          `SELECT ec.id, ec.code_hash, ec.has_custom_password, ec.employee_index, b.code as bureau_code
           FROM employee_codes ec
           JOIN bureaus b ON b.id = ec.bureau_id
           WHERE ec.id = ? AND ec.is_active = 1`
        )
        .get(user.employeeCodeId) as
        | {
            id: number;
            code_hash: string;
            has_custom_password: number;
            employee_index: number;
            bureau_code: string;
          }
        | undefined;

      if (!row) {
        res.status(404).json({ error: 'Employee account not found' });
        return;
      }

      const candidateCurrent = row.has_custom_password ? currentPassword : currentPassword.toUpperCase();
      if (!verifySecret(candidateCurrent, row.code_hash)) {
        res.status(401).json({ error: 'INVALID_CURRENT_PASSWORD' });
        return;
      }

      if (newPassword === currentPassword || (!row.has_custom_password && newPassword.toUpperCase() === candidateCurrent)) {
        res.status(400).json({ error: 'SAME_PASSWORD' });
        return;
      }

      const newHash = hashSecret(newPassword, 4096);
      const employeeTag = `SHS-${row.bureau_code}-${String(row.employee_index).padStart(3, '0')}`;
      const updatedMasked = `${employeeTag}-••••••`;

      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(
          `UPDATE employee_codes
           SET code_hash = ?, code_masked = ?, has_custom_password = 1, password_updated_at = ?
           WHERE id = ?`
        ).run(newHash, updatedMasked, now, row.id);

        if (req.tokenHash) {
          db.prepare('DELETE FROM sessions WHERE employee_code_id = ? AND token_hash != ?').run(row.id, req.tokenHash);
        }
        db.exec('COMMIT');
      } catch {
        db.exec('ROLLBACK');
        res.status(500).json({ error: 'Failed to update password' });
        return;
      }

      res.json({
        ok: true,
        role: 'employee',
        employeeTag,
        updatedAt: now,
      });
    }
  );

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const bureauId = Number(req.body?.bureauId);
    const employeeName = typeof req.body?.employeeName === 'string' ? req.body.employeeName.trim().slice(0, 120) : '';
    const employeeIdInput = typeof req.body?.employeeId === 'string' ? req.body.employeeId.trim().toUpperCase().slice(0, 40) : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 400) : '';

    if (!Number.isInteger(bureauId) || bureauId <= 0) {
      res.status(400).json({ error: 'Valid bureau selection is required' });
      return;
    }
    if (employeeName.length < 2) {
      res.status(400).json({ error: 'Employee full name is required' });
      return;
    }

    const bureau = db
      .prepare('SELECT id, code, name_am, name_om, name_en FROM bureaus WHERE id = ?')
      .get(bureauId) as
      | { id: number; code: string; name_am: string; name_om: string; name_en: string }
      | undefined;

    if (!bureau) {
      res.status(404).json({ error: 'Bureau not found' });
      return;
    }

    let matchedCodeId: number | null = null;
    let matchedTag = '';

    if (employeeIdInput) {
      let parsedIndex: number | null = null;
      const fullMatch = employeeIdInput.match(/^SHS-([A-Z0-9]{2,10})-(\d{1,4})(?:-[A-Z0-9]{4,12})?$/);
      if (fullMatch) {
        if (fullMatch[1] !== bureau.code) {
          res.status(400).json({ error: 'EMPLOYEE_ID_BUREAU_MISMATCH' });
          return;
        }
        parsedIndex = Number(fullMatch[2]);
      } else if (/^\d{1,4}$/.test(employeeIdInput)) {
        parsedIndex = Number(employeeIdInput);
      }

      if (parsedIndex && Number.isInteger(parsedIndex) && parsedIndex > 0) {
        const empRow = db
          .prepare('SELECT id, employee_index FROM employee_codes WHERE bureau_id = ? AND employee_index = ? AND is_active = 1')
          .get(bureau.id, parsedIndex) as { id: number; employee_index: number } | undefined;
        if (empRow) {
          matchedCodeId = empRow.id;
          matchedTag = `SHS-${bureau.code}-${String(empRow.employee_index).padStart(3, '0')}`;
        }
      }
    }

    const requestCode = `RST-${generateRandomHex(3)}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO password_reset_requests
       (request_code, bureau_id, employee_code_id, employee_tag, employee_name, note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
    ).run(requestCode, bureau.id, matchedCodeId, matchedTag || employeeIdInput, employeeName, note, now);

    res.status(201).json({
      requestCode,
      bureauNameAm: bureau.name_am,
      bureauNameOm: bureau.name_om || bureau.name_en,
      bureauNameEn: bureau.name_en,
      employeeTag: matchedTag || employeeIdInput || null,
      createdAt: now,
    });
  });

  app.get('/api/mayor/forgot-passwords', authMiddleware, requireRole(['mayor']), (_req: AuthedRequest, res: Response) => {
    const requests = db
      .prepare(
        `SELECT r.id, r.request_code, r.bureau_id, r.employee_code_id, r.employee_tag,
                r.employee_name, r.note, r.status, r.resolved_at, r.created_at,
                b.code as bureau_code, b.name_am as bureau_name_am, b.name_om as bureau_name_om, b.name_en as bureau_name_en,
                b.employee_count as bureau_employee_count,
                (SELECT COUNT(*) FROM employee_codes ec WHERE ec.bureau_id = b.id AND ec.is_active = 1) as bureau_active_codes
         FROM password_reset_requests r
         JOIN bureaus b ON b.id = r.bureau_id
         ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC`
      )
      .all();

    res.json({ requests });
  });

  app.post('/api/mayor/forgot-passwords/:id/issue', authMiddleware, requireRole(['mayor']), (req: AuthedRequest, res: Response) => {
    const reqId = Number(req.params.id);
    if (!Number.isInteger(reqId) || reqId <= 0) {
      res.status(400).json({ error: 'Invalid request ID' });
      return;
    }

    const resetReq = db
      .prepare(
        `SELECT r.id, r.bureau_id, r.employee_code_id, r.employee_tag, r.employee_name, r.status,
                b.code as bureau_code, b.name_am as bureau_name_am, b.name_om as bureau_name_om, b.name_en as bureau_name_en
         FROM password_reset_requests r
         JOIN bureaus b ON b.id = r.bureau_id
         WHERE r.id = ?`
      )
      .get(reqId) as
      | {
          id: number;
          bureau_id: number;
          employee_code_id: number | null;
          employee_tag: string;
          employee_name: string;
          status: string;
          bureau_code: string;
          bureau_name_am: string;
          bureau_name_om: string;
          bureau_name_en: string;
        }
      | undefined;

    if (!resetReq) {
      res.status(404).json({ error: 'Reset request not found' });
      return;
    }

    const requestedIndex = req.body?.employeeIndex !== undefined ? Number(req.body.employeeIndex) : null;
    let empRow: { id: number; employee_index: number } | undefined;

    if (requestedIndex !== null) {
      if (!Number.isInteger(requestedIndex) || requestedIndex <= 0) {
        res.status(400).json({ error: 'Invalid employee index' });
        return;
      }
      empRow = db
        .prepare('SELECT id, employee_index FROM employee_codes WHERE bureau_id = ? AND employee_index = ? AND is_active = 1')
        .get(resetReq.bureau_id, requestedIndex) as { id: number; employee_index: number } | undefined;
    } else if (resetReq.employee_code_id) {
      empRow = db
        .prepare('SELECT id, employee_index FROM employee_codes WHERE id = ? AND is_active = 1')
        .get(resetReq.employee_code_id) as { id: number; employee_index: number } | undefined;
    }

    if (!empRow) {
      res.status(400).json({ error: 'EMPLOYEE_SLOT_REQUIRED' });
      return;
    }

    const idxStr = String(empRow.employee_index).padStart(3, '0');
    const employeeTag = `SHS-${resetReq.bureau_code}-${idxStr}`;
    const recoveryCode = `${employeeTag}-${generateRandomHex(3)}`;
    const masked = `${employeeTag}-••••••`;
    const newHash = hashSecret(recoveryCode, 4096);
    const now = new Date().toISOString();

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `UPDATE employee_codes
         SET code_hash = ?, code_masked = ?, has_custom_password = 0, password_updated_at = ?
         WHERE id = ?`
      ).run(newHash, masked, now, empRow.id);

      db.prepare('DELETE FROM sessions WHERE employee_code_id = ?').run(empRow.id);

      db.prepare(
        `UPDATE password_reset_requests
         SET employee_code_id = ?, employee_tag = ?, status = 'issued', resolved_at = ?
         WHERE id = ?`
      ).run(empRow.id, employeeTag, now, resetReq.id);

      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to issue recovery code' });
      return;
    }

    res.json({
      recoveryCode,
      employeeTag,
      employeeName: resetReq.employee_name,
      bureauNameAm: resetReq.bureau_name_am,
      bureauNameOm: resetReq.bureau_name_om || resetReq.bureau_name_en,
      bureauNameEn: resetReq.bureau_name_en,
      resolvedAt: now,
    });
  });

  app.post('/api/mayor/forgot-passwords/:id/dismiss', authMiddleware, requireRole(['mayor']), (req: AuthedRequest, res: Response) => {
    const reqId = Number(req.params.id);
    if (!Number.isInteger(reqId) || reqId <= 0) {
      res.status(400).json({ error: 'Invalid request ID' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare("UPDATE password_reset_requests SET status = 'dismissed', resolved_at = ? WHERE id = ?").run(now, reqId);
    res.json({ ok: true });
  });

  app.post('/api/auth/logout', authMiddleware, (req: AuthedRequest, res: Response) => {
    if (req.tokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.tokenHash);
    }
    if (req.user?.role === 'cabinet' || req.user?.role === 'mayor') {
      const trackedMonths = db.prepare('SELECT report_month FROM monthly_vault_state').all() as Array<{
        report_month: string;
      }>;
      const nowIso = new Date().toISOString();
      for (const m of trackedMonths) {
        pruneExpiredCabinetUnlocks(m.report_month);
      }
      db.prepare('UPDATE monthly_vault_state SET last_accessed_at = ? WHERE unlocked_at IS NOT NULL').run(nowIso);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', authMiddleware, (req: AuthedRequest, res: Response) => {
    let bureau = null;
    let employeeTag: string | null = null;
    if (req.user?.bureauId) {
      bureau = db
        .prepare(
          'SELECT id, code, name_am, name_om, name_en, duties_am, duties_om, duties_en, services_am, services_om, services_en FROM bureaus WHERE id = ?'
        )
        .get(req.user.bureauId);
    }
    if (req.user?.employeeCodeId) {
      const empRow = db
        .prepare(
          `SELECT ec.employee_index, b.code as bureau_code
           FROM employee_codes ec JOIN bureaus b ON b.id = ec.bureau_id
           WHERE ec.id = ?`
        )
        .get(req.user.employeeCodeId) as { employee_index: number; bureau_code: string } | undefined;
      if (empRow) {
        employeeTag = `SHS-${empRow.bureau_code}-${String(empRow.employee_index).padStart(3, '0')}`;
      }
    }
    res.json({ user: { ...req.user, employeeTag }, bureau });
  });

  app.get('/api/bureaus', (_req: Request, res: Response) => {
    const rows = db
      .prepare(
        `SELECT b.id, b.code, b.name_am, b.name_om, b.name_en,
                b.duties_am, b.duties_om, b.duties_en,
                b.services_am, b.services_om, b.services_en,
                b.employee_count, b.created_at, b.updated_at,
                (SELECT COUNT(*) FROM employee_codes ec WHERE ec.bureau_id = b.id AND ec.is_active = 1) as active_codes_count
         FROM bureaus b
         ORDER BY b.id ASC`
      )
      .all();
    res.json({ bureaus: rows });
  });

  app.post('/api/bureaus', authMiddleware, requireRole(['mayor']), (req: AuthedRequest, res: Response) => {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const nameAm = typeof req.body?.name_am === 'string' ? req.body.name_am.trim() : '';
    const nameOm = typeof req.body?.name_om === 'string' ? req.body.name_om.trim() : '';
    const nameEn = typeof req.body?.name_en === 'string' ? req.body.name_en.trim() : '';
    const dutiesAm = typeof req.body?.duties_am === 'string' ? req.body.duties_am.trim() : '';
    const dutiesOm = typeof req.body?.duties_om === 'string' ? req.body.duties_om.trim() : '';
    const dutiesEn = typeof req.body?.duties_en === 'string' ? req.body.duties_en.trim() : '';
    const servicesAm = typeof req.body?.services_am === 'string' ? req.body.services_am.trim() : '';
    const servicesOm = typeof req.body?.services_om === 'string' ? req.body.services_om.trim() : '';
    const servicesEn = typeof req.body?.services_en === 'string' ? req.body.services_en.trim() : '';
    const employeeCount = Number(req.body?.employee_count ?? 0);

    if (!/^[A-Z0-9]{2,10}$/.test(rawCode) || rawCode === 'CAB') {
      res.status(400).json({ error: 'Bureau code must be 2-10 uppercase alphanumeric characters (and not CAB)' });
      return;
    }

    const finalNameAm = (nameAm || nameOm || nameEn).slice(0, 160);
    const finalNameOm = (nameOm || nameEn || nameAm).slice(0, 160);
    const finalNameEn = (nameEn || nameOm || nameAm).slice(0, 160);
    const finalDutiesAm = (dutiesAm || dutiesOm || dutiesEn).slice(0, 1500);
    const finalDutiesOm = (dutiesOm || dutiesEn || dutiesAm).slice(0, 1500);
    const finalDutiesEn = (dutiesEn || dutiesOm || dutiesAm).slice(0, 1500);
    const finalServicesAm = (servicesAm || servicesOm || servicesEn).slice(0, 1500);
    const finalServicesOm = (servicesOm || servicesEn || servicesAm).slice(0, 1500);
    const finalServicesEn = (servicesEn || servicesOm || servicesAm).slice(0, 1500);

    if (finalNameAm.length < 2 || finalDutiesAm.length < 5 || finalServicesAm.length < 5) {
      res.status(400).json({ error: 'Bureau name, duties, and services are required' });
      return;
    }
    if (!Number.isInteger(employeeCount) || employeeCount < 0 || employeeCount > 1000) {
      res.status(400).json({ error: 'Employee count must be an integer between 0 and 1000' });
      return;
    }

    const exists = db.prepare('SELECT id FROM bureaus WHERE code = ?').get(rawCode);
    if (exists) {
      res.status(409).json({ error: 'Bureau code already exists' });
      return;
    }

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO bureaus (code, name_am, name_om, name_en, duties_am, duties_om, duties_en, services_am, services_om, services_en, employee_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        rawCode,
        finalNameAm,
        finalNameOm,
        finalNameEn,
        finalDutiesAm,
        finalDutiesOm,
        finalDutiesEn,
        finalServicesAm,
        finalServicesOm,
        finalServicesEn,
        employeeCount,
        now,
        now
      );

    const bureauId = Number(info.lastInsertRowid);
    let generatedCodes: Array<{ employeeIndex: number; code: string; masked: string }> = [];
    if (employeeCount > 0) {
      generatedCodes = generateEmployeeBatch(bureauId, rawCode, employeeCount);
    }

    const bureau = db.prepare('SELECT * FROM bureaus WHERE id = ?').get(bureauId);
    res.status(201).json({ bureau, generatedCodes });
  });

  app.put('/api/bureaus/:id', authMiddleware, requireRole(['mayor']), (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid bureau ID' });
      return;
    }
    const existing = db.prepare('SELECT * FROM bureaus WHERE id = ?').get(id) as
      | {
          id: number;
          code: string;
          name_am: string;
          name_om: string;
          name_en: string;
          duties_am: string;
          duties_om: string;
          duties_en: string;
          services_am: string;
          services_om: string;
          services_en: string;
        }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Bureau not found' });
      return;
    }

    const nameAm = (typeof req.body?.name_am === 'string' && req.body.name_am.trim() ? req.body.name_am.trim() : existing.name_am).slice(0, 160);
    const nameOm = (typeof req.body?.name_om === 'string' && req.body.name_om.trim() ? req.body.name_om.trim() : existing.name_om).slice(0, 160);
    const nameEn = (typeof req.body?.name_en === 'string' && req.body.name_en.trim() ? req.body.name_en.trim() : existing.name_en).slice(0, 160);
    const dutiesAm = (typeof req.body?.duties_am === 'string' && req.body.duties_am.trim() ? req.body.duties_am.trim() : existing.duties_am).slice(0, 1500);
    const dutiesOm = (typeof req.body?.duties_om === 'string' && req.body.duties_om.trim() ? req.body.duties_om.trim() : existing.duties_om).slice(0, 1500);
    const dutiesEn = (typeof req.body?.duties_en === 'string' && req.body.duties_en.trim() ? req.body.duties_en.trim() : existing.duties_en).slice(0, 1500);
    const servicesAm = (typeof req.body?.services_am === 'string' && req.body.services_am.trim() ? req.body.services_am.trim() : existing.services_am).slice(0, 1500);
    const servicesOm = (typeof req.body?.services_om === 'string' && req.body.services_om.trim() ? req.body.services_om.trim() : existing.services_om).slice(0, 1500);
    const servicesEn = (typeof req.body?.services_en === 'string' && req.body.services_en.trim() ? req.body.services_en.trim() : existing.services_en).slice(0, 1500);

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE bureaus
       SET name_am = ?, name_om = ?, name_en = ?,
           duties_am = ?, duties_om = ?, duties_en = ?,
           services_am = ?, services_om = ?, services_en = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(nameAm, nameOm, nameEn, dutiesAm, dutiesOm, dutiesEn, servicesAm, servicesOm, servicesEn, now, id);

    const updated = db.prepare('SELECT * FROM bureaus WHERE id = ?').get(id);
    res.json({ bureau: updated });
  });

  app.post(
    '/api/bureaus/:id/generate-codes',
    authMiddleware,
    requireRole(['mayor']),
    (req: AuthedRequest, res: Response) => {
      const id = Number(req.params.id);
      const employeeCount = Number(req.body?.employeeCount);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid bureau ID' });
        return;
      }
      if (!Number.isInteger(employeeCount) || employeeCount < 1 || employeeCount > 1000) {
        res.status(400).json({ error: 'Employee count must be between 1 and 1000' });
        return;
      }

      const bureau = db.prepare('SELECT id, code, name_am, name_om, name_en FROM bureaus WHERE id = ?').get(id) as
        | { id: number; code: string; name_am: string; name_om: string; name_en: string }
        | undefined;
      if (!bureau) {
        res.status(404).json({ error: 'Bureau not found' });
        return;
      }

      const generatedCodes = generateEmployeeBatch(bureau.id, bureau.code, employeeCount);
      const updatedBureau = db.prepare('SELECT * FROM bureaus WHERE id = ?').get(id);

      res.json({
        bureau: updatedBureau,
        generatedCodes,
      });
    }
  );

  app.get('/api/bureaus/:id/codes', authMiddleware, requireRole(['mayor']), (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid bureau ID' });
      return;
    }
    const codes = db
      .prepare(
        `SELECT id, employee_index, code_masked, is_active, submissions_count, created_at
         FROM employee_codes
         WHERE bureau_id = ?
         ORDER BY employee_index ASC`
      )
      .all(id);
    res.json({ codes });
  });

  app.get('/api/cabinet', authMiddleware, requireRole(['mayor', 'cabinet']), (_req: AuthedRequest, res: Response) => {
    const seats = db
      .prepare(
        `SELECT seat_number, title_am, title_om, title_en, holder_name, code_prefix, updated_at,
                CASE WHEN code_hash != '' THEN 1 ELSE 0 END as has_code
         FROM cabinet_members
         ORDER BY seat_number ASC`
      )
      .all();
    res.json({ cabinet: seats });
  });

  app.post('/api/cabinet/regenerate-all', authMiddleware, requireRole(['mayor']), (_req: AuthedRequest, res: Response) => {
    const cabinetCodes = generateCabinetBatch();
    res.json({ cabinetCodes });
  });

  app.put('/api/cabinet/:seatNumber', authMiddleware, requireRole(['mayor']), (req: AuthedRequest, res: Response) => {
    const seatNumber = Number(req.params.seatNumber);
    if (!Number.isInteger(seatNumber) || seatNumber < 1 || seatNumber > 10) {
      res.status(400).json({ error: 'Seat number must be between 1 and 10' });
      return;
    }
    const existing = db.prepare('SELECT * FROM cabinet_members WHERE seat_number = ?').get(seatNumber) as
      | { seat_number: number; title_am: string; title_om: string; title_en: string; holder_name: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Cabinet seat not found' });
      return;
    }

    const titleAm = (typeof req.body?.title_am === 'string' && req.body.title_am.trim() ? req.body.title_am.trim() : existing.title_am).slice(0, 140);
    const titleOm = (typeof req.body?.title_om === 'string' && req.body.title_om.trim() ? req.body.title_om.trim() : existing.title_om).slice(0, 140);
    const titleEn = (typeof req.body?.title_en === 'string' && req.body.title_en.trim() ? req.body.title_en.trim() : existing.title_en).slice(0, 140);
    const holderName = (typeof req.body?.holder_name === 'string' ? req.body.holder_name.trim() : existing.holder_name).slice(0, 100);
    const regenerateCode = Boolean(req.body?.regenerateCode);
    const now = new Date().toISOString();

    let newPlainCode: string | null = null;
    if (regenerateCode) {
      const seatStr = String(seatNumber).padStart(2, '0');
      newPlainCode = `SHS-CAB-${seatStr}-${generateRandomHex(3)}`;
      const masked = `SHS-CAB-${seatStr}-••••••`;
      const hashed = hashSecret(newPlainCode, 4096);
      db.prepare(
        `UPDATE cabinet_members
         SET title_am = ?, title_om = ?, title_en = ?, holder_name = ?, code_hash = ?, code_prefix = ?, demo_code = ?, has_custom_password = 0, password_updated_at = NULL, updated_at = ?
         WHERE seat_number = ?`
      ).run(titleAm, titleOm, titleEn, holderName, hashed, masked, newPlainCode, now, seatNumber);
    } else {
      db.prepare(
        `UPDATE cabinet_members
         SET title_am = ?, title_om = ?, title_en = ?, holder_name = ?, updated_at = ?
         WHERE seat_number = ?`
      ).run(titleAm, titleOm, titleEn, holderName, now, seatNumber);
    }

    const updated = db
      .prepare(
        `SELECT seat_number, title_am, title_om, title_en, holder_name, code_prefix, updated_at,
                CASE WHEN code_hash != '' THEN 1 ELSE 0 END as has_code
         FROM cabinet_members WHERE seat_number = ?`
      )
      .get(seatNumber);

    res.json({ seat: updated, generatedCode: newPlainCode });
  });

  app.post('/api/reports', authMiddleware, requireRole(['employee']), (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (!user.bureauId || !user.employeeCodeId) {
      res.status(403).json({ error: 'Employee bureau context missing' });
      return;
    }

    const isAnonymous = req.body?.isAnonymous !== false;
    const reporterName = isAnonymous
      ? null
      : typeof req.body?.reporterName === 'string'
        ? req.body.reporterName.trim().slice(0, 120)
        : '';
    const reporterRole = isAnonymous
      ? null
      : typeof req.body?.reporterRole === 'string'
        ? req.body.reporterRole.trim().slice(0, 120)
        : '';

    if (!isAnonymous && (!reporterName || reporterName.length < 2)) {
      res.status(400).json({ error: 'Reporter name is required for named submissions' });
      return;
    }

    const rawCategory =
      typeof req.body?.reportCategory === 'string' ? req.body.reportCategory.trim().toUpperCase() : 'CORRUPTION';
    if (!['CORRUPTION', 'ETHICS', 'INSTITUTIONAL'].includes(rawCategory)) {
      res.status(400).json({ error: 'Invalid report category' });
      return;
    }

    const suspectName = typeof req.body?.suspectName === 'string' ? req.body.suspectName.trim().slice(0, 120) : '';
    const suspectRole = typeof req.body?.suspectRole === 'string' ? req.body.suspectRole.trim().slice(0, 120) : '';
    const corruptionType = typeof req.body?.corruptionType === 'string' ? req.body.corruptionType.trim().slice(0, 120) : '';
    const amountEtb = rawCategory === 'CORRUPTION' ? Number(req.body?.amountEtb ?? 0) : Number(req.body?.amountEtb ?? 0) || 0;
    const loopholeGap = typeof req.body?.loopholeGap === 'string' ? req.body.loopholeGap.trim().slice(0, 2000) : '';
    const proposedSolution =
      typeof req.body?.proposedSolution === 'string' ? req.body.proposedSolution.trim().slice(0, 2000) : '';
    const now = new Date().toISOString();
    const rawIncidentDt = typeof req.body?.incidentDatetime === 'string' ? req.body.incidentDatetime.trim() : '';
    let incidentDatetime = '';
    if (rawIncidentDt) {
      if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d$/.test(rawIncidentDt)) {
        res.status(400).json({ error: 'Valid incident date and time is required (YYYY-MM-DDTHH:mm)' });
        return;
      }
      incidentDatetime = rawIncidentDt;
    } else {
      incidentDatetime = now.slice(0, 16);
    }

    const derivedMonth = incidentDatetime.slice(0, 7);
    const requestedMonth =
      typeof req.body?.reportMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(req.body.reportMonth.trim())
        ? req.body.reportMonth.trim()
        : derivedMonth || getCurrentMonthString();

    if (suspectName.length < 2) {
      res.status(400).json({ error: 'Subject or suspect name is required' });
      return;
    }
    if (corruptionType.length < 2) {
      res.status(400).json({ error: 'Report sub-type is required' });
      return;
    }
    if (!Number.isFinite(amountEtb) || amountEtb < 0 || amountEtb > 10000000000) {
      res.status(400).json({ error: 'Financial amount must be a valid non-negative number' });
      return;
    }
    if (loopholeGap.length < 5) {
      res.status(400).json({ error: 'Please provide details of the issue or loophole' });
      return;
    }
    if (proposedSolution.length < 5) {
      res.status(400).json({ error: 'Please describe the recommended preventive solution or fix' });
      return;
    }

    const receiptId = `RPT-${requestedMonth.replace('-', '')}-${generateRandomHex(3)}`;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO corruption_reports
         (receipt_id, report_month, bureau_id, employee_code_id, is_anonymous, reporter_name, reporter_role,
          report_category, suspect_name, suspect_role, corruption_type, amount_etb, loophole_gap, proposed_solution, incident_datetime, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        receiptId,
        requestedMonth,
        user.bureauId,
        user.employeeCodeId,
        isAnonymous ? 1 : 0,
        reporterName,
        reporterRole || null,
        rawCategory,
        suspectName,
        suspectRole,
        corruptionType,
        amountEtb,
        loopholeGap,
        proposedSolution,
        incidentDatetime,
        now
      );

      db.prepare('UPDATE employee_codes SET submissions_count = submissions_count + 1 WHERE id = ?').run(
        user.employeeCodeId
      );
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to record report' });
      return;
    }

    res.status(201).json({
      receiptId,
      reportMonth: requestedMonth,
      incidentDatetime,
      reportCategory: rawCategory,
      isAnonymous,
      createdAt: now,
    });
  });

  app.get('/api/monthly-reports/months', authMiddleware, requireRole(['mayor', 'cabinet']), (_req: AuthedRequest, res: Response) => {
    const currentMonth = getCurrentMonthString();
    const rows = db
      .prepare(
        `SELECT report_month, COUNT(*) as report_count
         FROM corruption_reports
         GROUP BY report_month
         ORDER BY report_month DESC`
      )
      .all() as Array<{ report_month: string; report_count: number }>;

    const monthMap = new Map<string, number>();
    monthMap.set(currentMonth, 0);
    for (const r of rows) {
      monthMap.set(r.report_month, r.report_count);
    }

    const months = Array.from(monthMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([month, reportCount]) => ({
        month,
        reportCount,
        unlockProgress: getMonthUnlockProgress(month),
      }));

    res.json({ months, currentMonth });
  });

  app.get('/api/monthly-reports/:month', authMiddleware, requireRole(['mayor', 'cabinet']), (req: AuthedRequest, res: Response) => {
    const month = String(req.params.month || '').trim();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      res.status(400).json({ error: 'Invalid month format (expected YYYY-MM)' });
      return;
    }

    const unlockProgress = getMonthUnlockProgress(month);
    const meta = db
      .prepare(
        `SELECT COUNT(*) as totalReports, COUNT(DISTINCT bureau_id) as participatingBureaus
         FROM corruption_reports WHERE report_month = ?`
      )
      .get(month) as { totalReports: number; participatingBureaus: number };

    if (!unlockProgress.isUnlocked) {
      res.json({
        unlocked: false,
        month,
        unlockProgress,
        aggregateMeta: meta,
      });
      return;
    }

    touchMonthVaultActivity(month, true);

    const summary = db
      .prepare(
        `SELECT COUNT(*) as totalReports,
                COALESCE(SUM(amount_etb), 0) as totalAmountEtb,
                SUM(CASE WHEN is_anonymous = 1 THEN 1 ELSE 0 END) as anonymousCount,
                SUM(CASE WHEN is_anonymous = 0 THEN 1 ELSE 0 END) as namedCount,
                SUM(CASE WHEN report_category = 'CORRUPTION' THEN 1 ELSE 0 END) as corruptionCount,
                SUM(CASE WHEN report_category = 'ETHICS' THEN 1 ELSE 0 END) as ethicsCount,
                SUM(CASE WHEN report_category = 'INSTITUTIONAL' THEN 1 ELSE 0 END) as institutionalCount,
                SUM(CASE WHEN review_status = 'new' OR review_status IS NULL THEN 1 ELSE 0 END) as newCount,
                SUM(CASE WHEN review_status = 'investigating' THEN 1 ELSE 0 END) as investigatingCount,
                SUM(CASE WHEN review_status = 'action_taken' THEN 1 ELSE 0 END) as actionTakenCount,
                SUM(CASE WHEN review_status = 'closed' THEN 1 ELSE 0 END) as closedCount,
                COUNT(DISTINCT bureau_id) as bureausAffected
         FROM corruption_reports
         WHERE report_month = ?`
      )
      .get(month) as {
      totalReports: number;
      totalAmountEtb: number;
      anonymousCount: number;
      namedCount: number;
      corruptionCount: number;
      ethicsCount: number;
      institutionalCount: number;
      newCount: number;
      investigatingCount: number;
      actionTakenCount: number;
      closedCount: number;
      bureausAffected: number;
    };

    const byBureau = db
      .prepare(
        `SELECT b.id as bureau_id, b.code as bureau_code, b.name_am, b.name_om, b.name_en, b.employee_count,
                COUNT(cr.id) as report_count,
                COALESCE(SUM(cr.amount_etb), 0) as total_amount_etb,
                SUM(CASE WHEN cr.is_anonymous = 1 THEN 1 ELSE 0 END) as anonymous_count
         FROM bureaus b
         LEFT JOIN corruption_reports cr ON cr.bureau_id = b.id AND cr.report_month = ?
         GROUP BY b.id
         ORDER BY report_count DESC, total_amount_etb DESC, b.id ASC`
      )
      .all(month);

    const byType = db
      .prepare(
        `SELECT report_category, corruption_type, COUNT(*) as count, COALESCE(SUM(amount_etb), 0) as total_amount_etb
         FROM corruption_reports
         WHERE report_month = ?
         GROUP BY report_category, corruption_type
         ORDER BY count DESC, total_amount_etb DESC`
      )
      .all(month);

    const reports = db
      .prepare(
        `SELECT cr.id, cr.receipt_id, cr.report_month, cr.bureau_id,
                b.code as bureau_code, b.name_am as bureau_name_am, b.name_om as bureau_name_om, b.name_en as bureau_name_en,
                cr.is_anonymous,
                CASE WHEN cr.is_anonymous = 1 THEN NULL ELSE cr.reporter_name END as reporter_name,
                CASE WHEN cr.is_anonymous = 1 THEN NULL ELSE cr.reporter_role END as reporter_role,
                cr.report_category, cr.suspect_name, cr.suspect_role, cr.corruption_type, cr.amount_etb,
                cr.loophole_gap, cr.proposed_solution, cr.incident_datetime,
                cr.review_status, cr.mayor_note, cr.reviewed_at, cr.created_at
         FROM corruption_reports cr
         JOIN bureaus b ON b.id = cr.bureau_id
         WHERE cr.report_month = ?
         ORDER BY cr.created_at DESC`
      )
      .all(month);

    res.json({
      unlocked: true,
      month,
      unlockProgress,
      summary,
      byBureau,
      byType,
      reports,
    });
  });

  app.post(
    '/api/monthly-reports/:month/unlock',
    authMiddleware,
    requireRole(['mayor', 'cabinet']),
    (req: AuthedRequest, res: Response) => {
      const month = String(req.params.month || '').trim();
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        res.status(400).json({ error: 'Invalid month format (expected YYYY-MM)' });
        return;
      }

      const codesInput: string[] = [];
      if (typeof req.body?.accessCode === 'string' && req.body.accessCode.trim()) {
        codesInput.push(req.body.accessCode.trim());
      }
      if (Array.isArray(req.body?.accessCodes)) {
        for (const c of req.body.accessCodes) {
          if (typeof c === 'string' && c.trim()) {
            codesInput.push(c.trim());
          }
        }
      }

      if (codesInput.length === 0 || codesInput.length > 15) {
        res.status(400).json({ error: 'Provide between 1 and 15 access codes to verify' });
        return;
      }

      pruneExpiredCabinetUnlocks(month);

      const now = new Date().toISOString();
      const verifiedResults: Array<{
        signerType: 'mayor' | 'cabinet';
        seatNumber: number;
        labelAm: string;
        labelOm: string;
        labelEn: string;
      }> = [];
      let rejectedCount = 0;

      const insertUnlock = db.prepare(
        `INSERT OR IGNORE INTO monthly_unlocks (report_month, signer_type, seat_number, verified_at)
         VALUES (?, ?, ?, ?)`
      );

      for (const candidate of codesInput) {
        if (verifyMayorCode(candidate)) {
          insertUnlock.run(month, 'mayor', 0, now);
          verifiedResults.push({
            signerType: 'mayor',
            seatNumber: 0,
            labelAm: 'የከንቲባ ጽሕፈት ቤት',
            labelOm: 'Waajjira Kantiibaa',
            labelEn: "Mayor's Office",
          });
          continue;
        }
        let cabResult = verifyCabinetCode(candidate);
        if (cabResult.ambiguous && req.user?.role === 'cabinet' && req.user.seatNumber) {
          cabResult = verifyCabinetCode(candidate, req.user.seatNumber);
        }
        if (cabResult.match) {
          const cab = cabResult.match;
          insertUnlock.run(month, 'cabinet', cab.seatNumber, now);
          verifiedResults.push({
            signerType: 'cabinet',
            seatNumber: cab.seatNumber,
            labelAm: cab.titleAm,
            labelOm: cab.titleOm,
            labelEn: cab.titleEn,
          });
          continue;
        }
        rejectedCount++;
      }

      if (verifiedResults.length === 0) {
        res.status(401).json({
          error: 'No valid Mayor or Cabinet access code matched',
          rejectedCount,
          unlockProgress: getMonthUnlockProgress(month),
        });
        return;
      }

      const currentRows = db
        .prepare('SELECT signer_type, seat_number FROM monthly_unlocks WHERE report_month = ?')
        .all(month) as Array<{ signer_type: string; seat_number: number }>;
      const hasMayor = currentRows.some((r) => r.signer_type === 'mayor' && r.seat_number === 0);
      const cabSeatsCount = currentRows.filter(
        (r) => r.signer_type === 'cabinet' && r.seat_number >= 1 && r.seat_number <= 10
      ).length;
      touchMonthVaultActivity(month, hasMayor && cabSeatsCount === 10);

      res.json({
        verified: verifiedResults,
        rejectedCount,
        unlockProgress: getMonthUnlockProgress(month),
      });
    }
  );

  app.post(
    '/api/monthly-reports/:month/lock',
    authMiddleware,
    requireRole(['mayor']),
    (req: AuthedRequest, res: Response) => {
      const month = String(req.params.month || '').trim();
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        res.status(400).json({ error: 'Invalid month format' });
        return;
      }
      db.prepare('DELETE FROM monthly_unlocks WHERE report_month = ?').run(month);
      db.prepare('DELETE FROM monthly_vault_state WHERE report_month = ?').run(month);
      res.json({ ok: true, unlockProgress: getMonthUnlockProgress(month) });
    }
  );

  app.patch(
    '/api/monthly-reports/cases/:id/status',
    authMiddleware,
    requireRole(['mayor']),
    (req: AuthedRequest, res: Response) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid report ID' });
        return;
      }

      const reviewStatus = typeof req.body?.reviewStatus === 'string' ? req.body.reviewStatus.trim() : '';
      if (!['new', 'investigating', 'action_taken', 'closed'].includes(reviewStatus)) {
        res.status(400).json({ error: 'Invalid review status' });
        return;
      }

      const mayorNote = typeof req.body?.mayorNote === 'string' ? req.body.mayorNote.trim().slice(0, 1000) : '';
      const existing = db.prepare('SELECT id, report_month FROM corruption_reports WHERE id = ?').get(id) as
        | { id: number; report_month: string }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Report not found' });
        return;
      }

      const progress = getMonthUnlockProgress(existing.report_month);
      if (!progress.isUnlocked) {
        res.status(403).json({ error: 'Monthly report must be unlocked (11/11) before updating case status' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare('UPDATE corruption_reports SET review_status = ?, mayor_note = ?, reviewed_at = ? WHERE id = ?').run(
        reviewStatus,
        mayorNote,
        now,
        id
      );
      touchMonthVaultActivity(existing.report_month, true);

      res.json({
        ok: true,
        id,
        review_status: reviewStatus,
        mayor_note: mayorNote,
        reviewed_at: now,
      });
    }
  );

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Shashemene Mayor Office Anti-Corruption Portal listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
