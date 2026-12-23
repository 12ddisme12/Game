import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { IncomingMessage } from 'node:http';
import type { Express } from 'express';
import type { WebSocket } from 'ws';

const lifetime = 7 * 24 * 3600_000;
const cookie = 'tnkh_session';

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

function sessionId(req: IncomingMessage) {
  const token = req.headers.cookie?.match(
    /(?:^|;\s*)tnkh_session=([0-9a-f]{64})(?:;|$)/,
  )?.[1];
  return token ? createHash('sha256').update(token).digest('hex') : '';
}

function validOrigin(req: IncomingMessage) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return (
    origin === 'https://' + req.headers.host ||
    origin === 'http://' + req.headers.host
  );
}

export function installAuth(app: Express) {
  // Keep credentials outside both the Vite project and the public asset directory.
  const folder = process.env.TNKH_AUTH_DIR || join(homedir(), '.tnkh');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(folder, 'accounts.sqlite'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, digest BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL
    );
  `);
  const lookup = db.prepare(
    'SELECT id, name FROM accounts WHERE id = (SELECT account FROM sessions WHERE id = ? AND expires > ?)',
  );
  const active = new Map<WebSocket, string>();
  function revoke(id: string) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
    for (const [ws, key] of active)
      if (key === id) ws.close(4001, 'Signed out');
  }
  const attempts = new Map<string, { count: number; until: number }>();
  let pending = 0;
  setInterval(() => {
    const now = Date.now();
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now);
    for (const [ip, entry] of attempts)
      if (entry.until <= now) attempts.delete(ip);
    for (const [ws, id] of active)
      if (!lookup.get(id, now)) ws.close(4001, 'Expired');
  }, 60000).unref();

  app.use('/api/auth', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (
      !validOrigin(req) ||
      (req.method === 'POST' && !req.is('application/json'))
    ) {
      res.sendStatus(403);
      return;
    }
    next();
  });
  app.get('/api/auth/session', (req, res) => {
    res.json({ account: lookup.get(sessionId(req), Date.now()) ?? null });
  });
  app.post('/api/auth/logout', (req, res) => {
    revoke(sessionId(req));
    res.clearCookie(cookie, { path: '/' });
    res.sendStatus(204);
  });
  app.post(['/api/auth/login', '/api/auth/register'], async (req, res) => {
    const registering = req.path.endsWith('/register');
    const name =
      typeof req.body?.name === 'string'
        ? req.body.name.trim().toLowerCase()
        : '';
    const password = req.body?.password;
    if (
      !/^[a-z0-9_]{3,24}$/.test(name) ||
      typeof password !== 'string' ||
      password.length < 10 ||
      password.length > 128
    ) {
      res
        .status(400)
        .json({
          error:
            'Tài khoản gồm 3–24 chữ cái không dấu, số hoặc dấu _. Mật khẩu cần 10–128 ký tự.',
        });
      return;
    }
    const ip = req.ip || 'unknown';
    const now = Date.now();
    let budget = attempts.get(ip);
    if (!budget || budget.until <= now) {
      budget = { count: 0, until: now + 60000 };
      attempts.set(ip, budget);
    }
    if (pending >= 2 || ++budget.count > 12) {
      res
        .status(429)
        .json({ error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau một phút.' });
      return;
    }
    pending++;
    try {
      const row = db
        .prepare('SELECT id, salt, digest FROM accounts WHERE name = ?')
        .get(name) as
        { id: string; salt: string; digest: Uint8Array } | undefined;
      const salt = row?.salt ?? randomBytes(16).toString('hex');
      const key = await derive(password, salt);
      const id = row?.id ?? randomUUID();
      if (registering) {
        const result = db
          .prepare('INSERT OR IGNORE INTO accounts VALUES (?,?,?,?)')
          .run(id, name, salt, key);
        if (!result.changes) {
          res.status(409).json({ error: 'Tên tài khoản đã được sử dụng.' });
          return;
        }
      } else if (!row || !timingSafeEqual(key, row.digest)) {
        res
          .status(401)
          .json({ error: 'Tên tài khoản hoặc mật khẩu chưa đúng.' });
        return;
      }
      const token = randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(
        createHash('sha256').update(token).digest('hex'),
        id,
        Date.now() + lifetime,
      );
      revoke(sessionId(req));
      res.cookie(cookie, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure:
          req.secure || req.headers.origin?.startsWith('https://') === true,
        maxAge: lifetime,
        path: '/',
      });
      res.json({ account: { id, name } });
    } catch {
      res.status(503).json({ error: 'Máy chủ đang bận. Vui lòng thử lại.' });
    } finally {
      pending--;
    }
  });
  return {
    authorized(req: IncomingMessage) {
      return (
        validOrigin(req) && Boolean(lookup.get(sessionId(req), Date.now()))
      );
    },
    bind(ws: WebSocket, req: IncomingMessage) {
      const id = sessionId(req);
      active.set(ws, id);
      ws.once('close', () => active.delete(ws));
    },
  };
}
