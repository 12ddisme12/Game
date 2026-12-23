import { installAuth } from './auth.ts';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express from 'express';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import type {
  LanternRecord,
  OnlinePlayerSnapshot,
  PlayerPose,
  WishRecord,
  WorldInitPayload,
} from './src/shared/lore.ts';
import { getClan, resolveClanId, resolveOutfitStyle, resolveWeaponType } from './src/shared/lore.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'world-state.json');

interface PersistedState {
  incenseCount: number;
  bellChimes: number;
  lanterns: LanternRecord[];
  wishes: WishRecord[];
}

function createInitialState(): PersistedState {
  const now = Date.now();
  return {
    incenseCount: 108,
    bellChimes: 36,
    lanterns: [
      {
        id: 'seed-l1',
        author: 'Vô Tâm',
        message: 'Nguyện cho gió tuyết ngoài kia lắng dịu, lòng người đều bình an.',
        color: '#f5cb6e',
        angle: 0.4,
        radius: 4.8,
        speed: 0.045,
        createdAt: now - 3600_000,
      },
      {
        id: 'seed-l2',
        author: 'Lý Hàn Y',
        message: 'Hoa đào Vọng Thành lại nở, người xưa vẫn vẹn nguyên trong ký ức.',
        color: '#f4a6b8',
        angle: 2.1,
        radius: 6.2,
        speed: 0.036,
        createdAt: now - 2400_000,
      },
      {
        id: 'seed-l3',
        author: 'Tiêu Sắt',
        message: 'Chúc chư vị ghé Tuyết Lạc Sơn Trang thượng lộ bình an.',
        color: '#7fd1be',
        angle: 3.9,
        radius: 5.5,
        speed: 0.04,
        createdAt: now - 1200_000,
      },
      {
        id: 'seed-l4',
        author: 'Lôi Vô Kiệt',
        message: 'Nhất kiếm khai thiên, thiếu niên chẳng ngại đường xa!',
        color: '#f5efe1',
        angle: 5.1,
        radius: 3.8,
        speed: 0.052,
        createdAt: now - 600_000,
      },
    ],
    wishes: [
      {
        id: 'seed-w1',
        author: 'Vô Tâm',
        clan: 'tuyet-nguyet',
        message: 'Thiên Ngoại Thiên gió lạnh, chúc chư vị giang hồ thượng lộ bình an.',
        kind: 'wish',
        createdAt: now - 4200_000,
      },
      {
        id: 'seed-w2',
        author: 'Vô Song',
        clan: 'tuyet-nguyet',
        message: 'Kiếm Trủng Vô Song Thành luôn chờ thiếu niên có duyên tới luận kiếm.',
        kind: 'lantern',
        createdAt: now - 2100_000,
      },
      {
        id: 'seed-w3',
        author: 'Tiêu Sắt',
        clan: 'tieu-thi',
        message: 'Rượu đã hâm nóng tại Tuyết Lạc Sơn Trang, mời bằng hữu Tiêu thị và bốn phương dừng chân.',
        kind: 'incense',
        createdAt: now - 900_000,
      },
    ],
  };
}

function loadState(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const migratedWishes: WishRecord[] = Array.isArray(parsed.wishes)
        ? parsed.wishes.slice(-60).map((w) => {
            const legacy = w as unknown as Record<string, unknown>;
            return {
              id: String(legacy.id ?? `w-${Math.random()}`),
              author: String(legacy.author ?? 'Thiếu Niên'),
              clan: resolveClanId(legacy.clan ?? legacy.sect),
              message: String(legacy.message ?? ''),
              kind: (legacy.kind === 'lantern' || legacy.kind === 'incense' ? legacy.kind : 'wish'),
              createdAt: Number(legacy.createdAt) || Date.now(),
            };
          })
        : [];
      return {
        incenseCount: typeof parsed.incenseCount === 'number' ? parsed.incenseCount : 108,
        bellChimes: typeof parsed.bellChimes === 'number' ? parsed.bellChimes : 36,
        lanterns: Array.isArray(parsed.lanterns) ? parsed.lanterns.slice(-40) : [],
        wishes: migratedWishes,
      };
    }
  } catch (err) {
    console.warn('Could not load world state, using initial state:', err);
  }
  return createInitialState();
}

const worldState: PersistedState = loadState();
let saveTimer: NodeJS.Timeout | null = null;

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${STATE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(worldState, null, 2), 'utf-8');
      fs.renameSync(tmp, STATE_FILE);
    } catch (err) {
      console.warn('Failed to persist world state:', err);
    }
  }, 600);
}

const VALID_POSES = new Set<PlayerPose>(['idle', 'walk', 'meditate', 'bow', 'sword', 'cast']);
const VALID_LANTERN_COLORS = new Set(['#f4a6b8', '#f5cb6e', '#7fd1be', '#f5efe1']);

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function clampCoord(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(-84, Math.min(84, num));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  const auth = installAuth(app);
  const onlinePlayers = new Map<string, OnlinePlayerSnapshot>();
  const socketsById = new Map<string, WebSocket>();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, online: onlinePlayers.size });
  });

  app.get('/api/world', (req, res) => {
    if (!auth.authorized(req)) return res.sendStatus(401);
    res.json({
      incenseCount: worldState.incenseCount,
      bellChimes: worldState.bellChimes,
      onlineCount: onlinePlayers.size,
      lanterns: worldState.lanterns,
      wishes: worldState.wishes.slice().reverse(),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  function broadcast(payload: unknown, excludeId?: string) {
    const data = JSON.stringify(payload);
    for (const [id, ws] of socketsById.entries()) {
      if (excludeId && id === excludeId) continue;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    }
  }

  wss.on('connection', (ws, req) => {
    if (!auth.authorized(req)) {
      ws.close(4001, 'Login required');
      return;
    }
    auth.bind(ws, req);
    const playerId = crypto.randomBytes(8).toString('hex');
    socketsById.set(playerId, ws);

    const initMsg: { type: 'world:init'; payload: WorldInitPayload } = {
      type: 'world:init',
      payload: {
        selfId: playerId,
        incenseCount: worldState.incenseCount,
        bellChimes: worldState.bellChimes,
        players: Array.from(onlinePlayers.values()),
        lanterns: worldState.lanterns,
        wishes: worldState.wishes.slice().reverse(),
      },
    };
    ws.send(JSON.stringify(initMsg));

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'player:join') {
        const name = cleanText(msg.name, 22) || 'Thiếu Niên';
        const clan = getClan(msg.clan ?? msg.sect);
        const realmIndex = Math.max(0, Math.min(5, Math.floor(Number(msg.realmIndex) || 0)));
        const weapon = resolveWeaponType(msg.weapon, clan.weapon);
        const outfitStyle = resolveOutfitStyle(msg.outfitStyle, clan.outfitStyle);
        const isFemale = typeof msg.isFemale === 'boolean' ? msg.isFemale : clan.defaultGender === 'female';

        const player: OnlinePlayerSnapshot = {
          id: playerId,
          name,
          clan: clan.id,
          robeColor: clan.robeColor,
          trimColor: clan.trimColor,
          weapon,
          outfitStyle,
          isFemale,
          x: clampCoord(msg.x, 0),
          z: clampCoord(msg.z, 8),
          yaw: Number.isFinite(Number(msg.yaw)) ? Number(msg.yaw) : 0,
          realmIndex,
          pose: 'idle',
        };
        onlinePlayers.set(playerId, player);
        broadcast({ type: 'player:upsert', player }, playerId);
        return;
      }

      const player = onlinePlayers.get(playerId);
      if (!player) return;

      if (type === 'player:move') {
        player.x = clampCoord(msg.x, player.x);
        player.z = clampCoord(msg.z, player.z);
        if (Number.isFinite(Number(msg.yaw))) player.yaw = Number(msg.yaw);
        if (VALID_POSES.has(msg.pose as PlayerPose)) player.pose = msg.pose as PlayerPose;
        if (typeof msg.realmIndex === 'number') {
          player.realmIndex = Math.max(0, Math.min(5, Math.floor(msg.realmIndex)));
        }
        broadcast(
          {
            type: 'player:moved',
            id: playerId,
            x: player.x,
            z: player.z,
            yaw: player.yaw,
            pose: player.pose,
            realmIndex: player.realmIndex,
          },
          playerId,
        );
        return;
      }

      if (type === 'player:chat') {
        const text = cleanText(msg.text, 120);
        if (!text) return;
        player.chatText = text;
        player.chatAt = Date.now();
        broadcast({
          type: 'player:chat',
          id: playerId,
          name: player.name,
          text,
          at: player.chatAt,
        });
        return;
      }

      if (type === 'ritual:incense') {
        worldState.incenseCount += 1;
        const note = cleanText(msg.message, 120);
        if (note) {
          const wish: WishRecord = {
            id: `w-${crypto.randomBytes(5).toString('hex')}`,
            author: player.name,
            clan: player.clan,
            message: note,
            kind: 'incense',
            createdAt: Date.now(),
          };
          worldState.wishes.push(wish);
          if (worldState.wishes.length > 60) worldState.wishes.shift();
          broadcast({ type: 'wish:added', wish });
        }
        scheduleSave();
        broadcast({
          type: 'ritual:incense',
          actor: player.name,
          incenseCount: worldState.incenseCount,
        });
        return;
      }

      if (type === 'ritual:bell') {
        worldState.bellChimes += 1;
        scheduleSave();
        broadcast({
          type: 'ritual:bell',
          actor: player.name,
          bellChimes: worldState.bellChimes,
        });
        return;
      }

      if (type === 'ritual:lantern') {
        const message =
          cleanText(msg.message, 140) || 'Nguyện cầu bình an trên mọi nẻo đường giang hồ.';
        const rawColor = typeof msg.color === 'string' ? msg.color : '#f5cb6e';
        const color = VALID_LANTERN_COLORS.has(rawColor) ? rawColor : '#f5cb6e';

        const lantern: LanternRecord = {
          id: `l-${crypto.randomBytes(5).toString('hex')}`,
          author: player.name,
          message,
          color,
          angle: Math.random() * Math.PI * 2,
          radius: 3.1 + Math.random() * 5.2,
          speed: 0.032 + Math.random() * 0.028,
          createdAt: Date.now(),
        };
        worldState.lanterns.push(lantern);
        if (worldState.lanterns.length > 40) worldState.lanterns.shift();

        const wish: WishRecord = {
          id: `w-${crypto.randomBytes(5).toString('hex')}`,
          author: player.name,
          clan: player.clan,
          message,
          kind: 'lantern',
          createdAt: lantern.createdAt,
        };
        worldState.wishes.push(wish);
        if (worldState.wishes.length > 60) worldState.wishes.shift();

        scheduleSave();
        broadcast({ type: 'ritual:lantern', lantern, wish });
        return;
      }

      if (type === 'ritual:wish') {
        const message = cleanText(msg.message, 160);
        if (!message) return;
        const wish: WishRecord = {
          id: `w-${crypto.randomBytes(5).toString('hex')}`,
          author: player.name,
          clan: player.clan,
          message,
          kind: 'wish',
          createdAt: Date.now(),
        };
        worldState.wishes.push(wish);
        if (worldState.wishes.length > 60) worldState.wishes.shift();
        scheduleSave();
        broadcast({ type: 'wish:added', wish });
      }
    });

    ws.on('close', () => {
      socketsById.delete(playerId);
      if (onlinePlayers.delete(playerId)) {
        broadcast({ type: 'player:left', id: playerId });
      }
    });
  });

  let viteServer: Awaited<ReturnType<typeof createViteServer>> | null = null;
  if (!isProduction) {
    viteServer = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        allowedHosts: ['localhost', '127.0.0.1', '.run.app'],
      },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.on('error', (err) => {
    console.error('Server error:', err);
    process.exit(1);
  });

  const shutdown = () => {
    wss.close();
    const closeVite = viteServer ? viteServer.close().catch(() => {}) : Promise.resolve();
    closeVite.finally(() => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 2000).unref();
    });
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ThieuNienKiemHanhOnline server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
