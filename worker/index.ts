import { DurableObject } from 'cloudflare:workers';
import { buildWednesdayRabbitResponse, isDecoyTrapPath } from './wednesday-rabbit';

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  SYNC_VAULT: DurableObjectNamespace<PocketSyncVault>;
}

interface PushSlotItem {
  slot: string;
  ciphertext: string;
  updatedAt: number;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

function jsonResp(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

function isValidVaultId(id: string): boolean {
  return /^[a-f0-9]{32,64}$/i.test(id);
}

/**
 * Zero-Knowledge Encrypted Sync Vault backed by Cloudflare Free Tier SQLite Durable Objects
 * and Hibernatable WebSockets. Stores strictly opaque AES-256-GCM ciphertext blobs.
 */
export class PocketSyncVault extends DurableObject {
  private initialized = false;

  private ensureSchema(): void {
    if (this.initialized) return;
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS vault_slots (
        slot TEXT PRIMARY KEY,
        ciphertext TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        device_id TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vault_meta (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS feedback_inbox (
        id TEXT PRIMARY KEY,
        created_at INTEGER NOT NULL,
        category TEXT NOT NULL,
        message TEXT NOT NULL,
        context_json TEXT NOT NULL
      );
    `);
    this.initialized = true;
  }

  private getSeq(): number {
    const rows = this.ctx.storage.sql
      .exec<{ v: string }>(`SELECT v FROM vault_meta WHERE k = 'seq'`)
      .toArray();
    return rows.length > 0 ? Number(rows[0].v) || 0 : 0;
  }

  private bumpSeq(): number {
    const next = this.getSeq() + 1;
    this.ctx.storage.sql.exec(
      `INSERT INTO vault_meta (k, v) VALUES ('seq', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`,
      String(next)
    );
    return next;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    this.ensureSchema();
    const url = new URL(request.url);

    if (isDecoyTrapPath(url.pathname)) {
      return buildWednesdayRabbitResponse(url.pathname);
    }
    const action = url.pathname.split('/').pop() || '';

    // 0. Founder's Tester Feedback Dropbox (strictly non-private metadata only)
    if (action === 'feedback') {
      if (request.method === 'POST') {
        let body: { category?: string; message?: string; context?: Record<string, unknown> };
        try {
          body = (await request.json()) as { category?: string; message?: string; context?: Record<string, unknown> };
        } catch {
          return jsonResp({ ok: false, error: 'Invalid feedback JSON' }, 400);
        }
        const message = String(body.message || '').trim().slice(0, 4000);
        if (!message) return jsonResp({ ok: false, error: 'Feedback message is required' }, 400);
        const category = String(body.category || 'feedback').trim().slice(0, 40);
        const rawCtx = body.context && typeof body.context === 'object' ? body.context : {};
        const safeCtx = {
          room: String(rawCtx.room || 'home').slice(0, 64),
          version: String(rawCtx.version || '').slice(0, 32),
          theme: String(rawCtx.theme || '').slice(0, 24),
          lang: String(rawCtx.lang || '').slice(0, 12),
        };
        const id = 'fb-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
        const createdAt = Date.now();
        this.ctx.storage.sql.exec(
          'INSERT INTO feedback_inbox (id, created_at, category, message, context_json) VALUES (?, ?, ?, ?, ?)',
          id,
          createdAt,
          category,
          message,
          JSON.stringify(safeCtx)
        );
        return jsonResp({ ok: true, id, savedAt: createdAt });
      }
      if (request.method === 'GET') {
        const rows = this.ctx.storage.sql
          .exec<{ id: string; created_at: number; category: string; message: string; context_json: string }>(
            'SELECT id, created_at, category, message, context_json FROM feedback_inbox ORDER BY created_at DESC LIMIT 50'
          )
          .toArray();
        return jsonResp({
          ok: true,
          count: rows.length,
          items: rows.map(r => ({
            id: r.id,
            createdAt: r.created_at,
            category: r.category,
            message: r.message,
            context: JSON.parse(r.context_json || '{}'),
          })),
        });
      }
    }

    // 1. Live Hibernatable WebSocket upgrade for instant cross-device sync pings
    if (action === 'ws' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      const deviceId = (url.searchParams.get('deviceId') || 'unknown').slice(0, 64);
      this.ctx.acceptWebSocket(server, [deviceId]);
      return new Response(null, { status: 101, webSocket: client });
    }

    // 2. Pull encrypted slots modified since ?since=<epochMs>
    if (action === 'pull' && request.method === 'GET') {
      const since = Math.max(0, Number(url.searchParams.get('since') || '0') || 0);
      const rows = since > 0
        ? this.ctx.storage.sql
            .exec<{ slot: string; ciphertext: string; updated_at: number; device_id: string }>(
              `SELECT slot, ciphertext, updated_at, device_id FROM vault_slots WHERE updated_at > ? ORDER BY updated_at ASC`,
              since
            )
            .toArray()
        : this.ctx.storage.sql
            .exec<{ slot: string; ciphertext: string; updated_at: number; device_id: string }>(
              `SELECT slot, ciphertext, updated_at, device_id FROM vault_slots ORDER BY updated_at ASC`
            )
            .toArray();

      return jsonResp({
        ok: true,
        serverNow: Date.now(),
        seq: this.getSeq(),
        items: rows.map(r => ({
          slot: r.slot,
          ciphertext: r.ciphertext,
          updatedAt: r.updated_at,
          deviceId: r.device_id,
        })),
      });
    }

    // 3. Push encrypted slots (never overwrites a newer server timestamp!)
    if (action === 'push' && request.method === 'POST') {
      let body: { deviceId?: string; items?: PushSlotItem[] };
      try {
        body = (await request.json()) as { deviceId?: string; items?: PushSlotItem[] };
      } catch {
        return jsonResp({ ok: false, error: 'Invalid JSON payload' }, 400);
      }

      const deviceId = String(body.deviceId || 'unknown').slice(0, 64);
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        return jsonResp({ ok: true, accepted: 0, seq: this.getSeq(), serverNow: Date.now() });
      }

      let accepted = 0;
      const acceptedSlots: string[] = [];

      for (const item of items.slice(0, 32)) {
        const slot = String(item.slot || '').trim();
        const ciphertext = String(item.ciphertext || '');
        const updatedAt = Math.max(1, Math.floor(Number(item.updatedAt) || 0));
        if (!/^[a-z0-9_-]{2,48}$/i.test(slot) || !ciphertext || ciphertext.length > 900_000) {
          continue;
        }
        const existing = this.ctx.storage.sql
          .exec<{ updated_at: number }>(`SELECT updated_at FROM vault_slots WHERE slot = ?`, slot)
          .toArray();

        if (existing.length === 0 || updatedAt >= existing[0].updated_at) {
          this.ctx.storage.sql.exec(
            `INSERT INTO vault_slots (slot, ciphertext, updated_at, device_id)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(slot) DO UPDATE SET
               ciphertext = excluded.ciphertext,
               updated_at = excluded.updated_at,
               device_id = excluded.device_id`,
            slot,
            ciphertext,
            updatedAt,
            deviceId
          );
          accepted += 1;
          acceptedSlots.push(slot);
        }
      }

      const seq = accepted > 0 ? this.bumpSeq() : this.getSeq();
      const serverNow = Date.now();

      if (accepted > 0) {
        const ping = JSON.stringify({ type: 'sync-ping', seq, deviceId, slots: acceptedSlots, serverNow });
        for (const ws of this.ctx.getWebSockets()) {
          const tags = this.ctx.getTags(ws);
          if (tags.includes(deviceId)) continue;
          try {
            ws.send(ping);
          } catch {}
        }
      }

      return jsonResp({ ok: true, accepted, seq, serverNow });
    }

    return jsonResp({ ok: false, error: 'Unknown sync action' }, 404);
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    if (message === 'ping') {
      try {
        ws.send(JSON.stringify({ type: 'pong', seq: this.getSeq(), serverNow: Date.now() }));
      } catch {}
    }
  }

  webSocketClose(ws: WebSocket): void {
    try {
      ws.close();
    } catch {}
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (isDecoyTrapPath(url.pathname)) {
      return buildWednesdayRabbitResponse(url.pathname);
    }

    if (url.pathname === '/api/feedback') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
      const id = env.SYNC_VAULT.idFromName('founder-feedback-dropbox-v1');
      const stub = env.SYNC_VAULT.get(id);
      return stub.fetch(request);
    }

    if (url.pathname === '/api/sync/ping') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
      return jsonResp({ ok: true, service: 'pocket-pda-live-sync', mode: 'cloudflare-do-sqlite', serverNow: Date.now() });
    }

    const match = url.pathname.match(/^\/api\/sync\/([a-f0-9]{32,64})\/(pull|push|ws)$/i);
    if (match) {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
      const vaultId = match[1].toLowerCase();
      if (!isValidVaultId(vaultId)) {
        return jsonResp({ ok: false, error: 'Invalid vault identifier' }, 400);
      }
      const id = env.SYNC_VAULT.idFromName(vaultId);
      const stub = env.SYNC_VAULT.get(id);
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
