import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import type { AuthoritativeRoomState } from '../shared/roomEngine';
import {
  createInitialRoomState,
  dispatchRoomAction,
  joinRoomAsGuest,
  sanitizeRoomSnapshot,
} from '../shared/roomEngine';
import type { ActionEnvelope, ActionResponse, AvatarId, Seat } from '../shared/types';

interface SeatAuthRecord {
  userId: string;
  seat: Seat;
  recoveryHash: string;
}

interface StoredRoom {
  room: AuthoritativeRoomState;
  codeHash: string;
  seats: {
    host: SeatAuthRecord;
    guest: SeatAuthRecord | null;
  };
  processedActions: Map<string, ActionResponse>;
  sseClients: Map<string, { res: ServerResponse; seat: Seat }>;
}

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function generateCaseNumber(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function getBearerUserId(req: IncomingMessage): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

export class LocalAuthoritativeEngine {
  private roomsById = new Map<string, StoredRoom>();
  private roomIdByCodeHash = new Map<string, string>();

  closeAllStreams(): void {
    for (const stored of this.roomsById.values()) {
      for (const client of stored.sseClients.values()) {
        try {
          client.res.end();
        } catch {
          // ignore
        }
      }
      stored.sseClients.clear();
    }
  }

  private broadcastRoom(stored: StoredRoom): void {
    for (const [clientId, client] of stored.sseClients.entries()) {
      try {
        const snap = sanitizeRoomSnapshot(stored.room, client.seat);
        client.res.write(`event: state\ndata: ${JSON.stringify(snap)}\n\n`);
      } catch {
        stored.sseClients.delete(clientId);
      }
    }
  }

  private findSeatForUser(stored: StoredRoom, userId: string): Seat | null {
    if (stored.seats.host.userId === userId) return 'host';
    if (stored.seats.guest?.userId === userId) return 'guest';
    return null;
  }

  async handleHttp(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (!url.pathname.startsWith('/api/local/')) return false;

    try {
      // 1. Create room
      if (req.method === 'POST' && url.pathname === '/api/local/rooms') {
        const userId = getBearerUserId(req) ?? crypto.randomUUID();
        const body = await readJsonBody(req);
        const hostName = String(body.displayName ?? 'Leo').slice(0, 24);
        const hostAvatar = body.avatarId as AvatarId | undefined;
        const roomId = crypto.randomUUID();
        const caseNumber = generateCaseNumber();
        const codeHash = sha256(caseNumber);
        const recoveryToken = crypto.randomBytes(24).toString('hex');

        const room = createInitialRoomState({
          roomId,
          caseNumber,
          hostName,
          hostAvatar,
          finaleSecretCode: process.env.FINALE_LETTER_CODE,
        });

        const stored: StoredRoom = {
          room,
          codeHash,
          seats: {
            host: { userId, seat: 'host', recoveryHash: sha256(recoveryToken) },
            guest: null,
          },
          processedActions: new Map(),
          sseClients: new Map(),
        };
        this.roomsById.set(roomId, stored);
        this.roomIdByCodeHash.set(codeHash, roomId);

        sendJson(res, 200, {
          roomId,
          caseNumber,
          seat: 'host',
          userId,
          recoveryToken,
          snapshot: sanitizeRoomSnapshot(room, 'host'),
        });
        return true;
      }

      // 2. Join room by Case Number
      if (req.method === 'POST' && url.pathname === '/api/local/rooms/join') {
        const userId = getBearerUserId(req) ?? crypto.randomUUID();
        const body = await readJsonBody(req);
        const caseNumber = String(body.caseNumber ?? '')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '');
        const guestName = String(body.displayName ?? 'Birthday VIP').slice(0, 24);
        const guestAvatar = body.avatarId as AvatarId | undefined;

        const roomId = this.roomIdByCodeHash.get(sha256(caseNumber));
        if (!roomId) {
          sendJson(res, 404, {
            errorCode: 'ROOM_NOT_FOUND',
            message: 'Case Number not found in Precinct records.',
          });
          return true;
        }

        const stored = this.roomsById.get(roomId)!;

        // Allow same userId to rejoin seamlessly
        const existingSeat = this.findSeatForUser(stored, userId);
        if (existingSeat) {
          sendJson(res, 200, {
            roomId,
            caseNumber: stored.room.publicState.caseNumber,
            seat: existingSeat,
            userId,
            snapshot: sanitizeRoomSnapshot(stored.room, existingSeat),
          });
          return true;
        }

        const joinRes = joinRoomAsGuest(stored.room, guestName, guestAvatar);
        if (!joinRes.ok) {
          sendJson(res, 403, { errorCode: joinRes.errorCode, message: joinRes.message });
          return true;
        }

        const recoveryToken = crypto.randomBytes(24).toString('hex');
        stored.room = joinRes.state;
        stored.seats.guest = {
          userId,
          seat: 'guest',
          recoveryHash: sha256(recoveryToken),
        };
        this.broadcastRoom(stored);

        sendJson(res, 200, {
          roomId,
          caseNumber: stored.room.publicState.caseNumber,
          seat: 'guest',
          userId,
          recoveryToken,
          snapshot: sanitizeRoomSnapshot(stored.room, 'guest'),
        });
        return true;
      }

      // 3. Reclaim seat using private recovery token (after browser/device switch)
      if (req.method === 'POST' && url.pathname === '/api/local/rooms/reclaim') {
        const newUserId = getBearerUserId(req) ?? crypto.randomUUID();
        const body = await readJsonBody(req);
        const roomId = String(body.roomId ?? '');
        const recoveryToken = String(body.recoveryToken ?? '');

        const stored = this.roomsById.get(roomId);
        if (!stored) {
          sendJson(res, 404, { errorCode: 'ROOM_NOT_FOUND', message: 'Room not found.' });
          return true;
        }

        const tokenHash = sha256(recoveryToken);
        let reclaimedSeat: Seat | null = null;
        if (stored.seats.host.recoveryHash === tokenHash) {
          stored.seats.host.userId = newUserId;
          reclaimedSeat = 'host';
        } else if (stored.seats.guest?.recoveryHash === tokenHash) {
          stored.seats.guest.userId = newUserId;
          reclaimedSeat = 'guest';
        }

        if (!reclaimedSeat) {
          sendJson(res, 403, {
            errorCode: 'INVALID_RECOVERY_TOKEN',
            message: 'Invalid seat recovery token.',
          });
          return true;
        }

        // Rotate recovery token on reclaim
        const nextRecoveryToken = crypto.randomBytes(24).toString('hex');
        if (reclaimedSeat === 'host') {
          stored.seats.host.recoveryHash = sha256(nextRecoveryToken);
        } else if (stored.seats.guest) {
          stored.seats.guest.recoveryHash = sha256(nextRecoveryToken);
        }

        const player = stored.room.publicState.players[reclaimedSeat];
        if (player) {
          stored.room = {
            ...stored.room,
            publicState: {
              ...stored.room.publicState,
              players: {
                ...stored.room.publicState.players,
                [reclaimedSeat]: { ...player, online: true, lastSeenAt: Date.now() },
              },
            },
          };
          this.broadcastRoom(stored);
        }

        sendJson(res, 200, {
          roomId,
          seat: reclaimedSeat,
          userId: newUserId,
          recoveryToken: nextRecoveryToken,
          snapshot: sanitizeRoomSnapshot(stored.room, reclaimedSeat),
        });
        return true;
      }

      // 4. Fetch snapshot
      if (req.method === 'GET' && url.pathname === '/api/local/snapshot') {
        const userId = getBearerUserId(req);
        const roomId = url.searchParams.get('roomId') ?? '';
        const stored = this.roomsById.get(roomId);
        if (!stored || !userId) {
          sendJson(res, 404, { errorCode: 'NOT_FOUND', message: 'Room or identity not found.' });
          return true;
        }
        const seat = this.findSeatForUser(stored, userId);
        if (!seat) {
          sendJson(res, 403, { errorCode: 'FORBIDDEN', message: 'Not a member of this room.' });
          return true;
        }
        sendJson(res, 200, sanitizeRoomSnapshot(stored.room, seat));
        return true;
      }

      // 5. Execute authoritative game action
      if (req.method === 'POST' && url.pathname === '/api/local/action') {
        const userId = getBearerUserId(req);
        const body = (await readJsonBody(req)) as unknown as ActionEnvelope;
        const stored = this.roomsById.get(body.roomId);
        if (!stored || !userId) {
          sendJson(res, 404, {
            status: 'error',
            version: 0,
            errorCode: 'ROOM_NOT_FOUND',
            message: 'Room or session not found.',
          } satisfies ActionResponse);
          return true;
        }

        const seat = this.findSeatForUser(stored, userId);
        if (!seat) {
          sendJson(res, 403, {
            status: 'error',
            version: stored.room.publicState.version,
            errorCode: 'FORBIDDEN',
            message: 'You are not a member of this room.',
          } satisfies ActionResponse);
          return true;
        }

        // Idempotency check BEFORE version check
        const existingOutcome = stored.processedActions.get(body.actionId);
        if (existingOutcome) {
          sendJson(res, 200, {
            ...existingOutcome,
            status: 'duplicate',
            snapshot: sanitizeRoomSnapshot(stored.room, seat),
          });
          return true;
        }

        const result = dispatchRoomAction(stored.room, seat, body);
        if (!result.ok) {
          sendJson(res, 200, {
            status: 'error',
            version: stored.room.publicState.version,
            errorCode: result.errorCode,
            message: result.message,
            snapshot: sanitizeRoomSnapshot(stored.room, seat),
          } satisfies ActionResponse);
          return true;
        }

        stored.room = result.state;
        const response: ActionResponse = {
          status: 'ok',
          version: stored.room.publicState.version,
          snapshot: sanitizeRoomSnapshot(stored.room, seat),
        };
        stored.processedActions.set(body.actionId, {
          status: 'ok',
          version: stored.room.publicState.version,
        });
        this.broadcastRoom(stored);

        sendJson(res, 200, response);
        return true;
      }

      // 6. SSE Realtime stream
      if (req.method === 'GET' && url.pathname === '/api/local/events') {
        const roomId = url.searchParams.get('roomId') ?? '';
        const userId = url.searchParams.get('userId') ?? '';
        const stored = this.roomsById.get(roomId);
        if (!stored || !userId) {
          res.statusCode = 404;
          res.end();
          return true;
        }
        const seat = this.findSeatForUser(stored, userId);
        if (!seat) {
          res.statusCode = 403;
          res.end();
          return true;
        }

        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });

        const clientId = crypto.randomUUID();
        stored.sseClients.set(clientId, { res, seat });

        // Mark player online
        const player = stored.room.publicState.players[seat];
        if (player && !player.online) {
          stored.room = {
            ...stored.room,
            publicState: {
              ...stored.room.publicState,
              players: {
                ...stored.room.publicState.players,
                [seat]: { ...player, online: true, lastSeenAt: Date.now() },
              },
            },
          };
          this.broadcastRoom(stored);
        } else {
          res.write(`event: state\ndata: ${JSON.stringify(sanitizeRoomSnapshot(stored.room, seat))}\n\n`);
        }

        const heartbeat = setInterval(() => {
          try {
            res.write(': ping\n\n');
          } catch {
            clearInterval(heartbeat);
          }
        }, 15_000);

        req.on('close', () => {
          clearInterval(heartbeat);
          stored.sseClients.delete(clientId);
          // Only mark offline if no other tab for same seat is connected
          const stillConnected = Array.from(stored.sseClients.values()).some((c) => c.seat === seat);
          if (!stillConnected) {
            const p = stored.room.publicState.players[seat];
            if (p) {
              stored.room = {
                ...stored.room,
                publicState: {
                  ...stored.room.publicState,
                  players: {
                    ...stored.room.publicState.players,
                    [seat]: { ...p, online: false, lastSeenAt: Date.now() },
                  },
                },
              };
              this.broadcastRoom(stored);
            }
          }
        });
        return true;
      }

      sendJson(res, 404, { errorCode: 'UNKNOWN_ROUTE', message: 'Not found' });
      return true;
    } catch (err) {
      sendJson(res, 500, {
        errorCode: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Unexpected server error',
      });
      return true;
    }
  }
}

export function localMultiplayerPlugin(): Plugin {
  const engine = new LocalAuthoritativeEngine();
  return {
    name: 'two-idiots-local-authoritative-server',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void engine.handleHttp(req, res).then((handled) => {
          if (!handled) next();
        });
      });
      server.httpServer?.once('close', () => {
        engine.closeAllStreams();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void engine.handleHttp(req, res).then((handled) => {
          if (!handled) next();
        });
      });
      server.httpServer?.once('close', () => {
        engine.closeAllStreams();
      });
    },
  };
}
