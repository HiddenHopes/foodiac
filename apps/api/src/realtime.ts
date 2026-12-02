import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { z } from 'zod';
import { corsOrigins } from './env.js';
import { verifyToken, type AuthUser } from './auth.js';
import { rooms, setIo } from './events.js';
import { prisma } from './db.js';
import { assertCanView, loadOrder, recordRiderLocation } from './services/orders.js';

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().nullable().optional(),
});

type Ack = (res: { ok: boolean; error?: string }) => void;

export function initRealtime(server: HttpServer) {
  const io = new Server(server, {
    cors: { origin: corsOrigins, credentials: true },
    pingInterval: 20_000,
    pingTimeout: 20_000,
  });
  setIo(io);

  // JWT handshake auth: client connects with `auth: { token }`
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) return next(new Error('unauthorized'));
      socket.data.user = verifyToken(token);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.data.user as AuthUser;
    await socket.join(rooms.user(user.id));
    if (user.role === 'RIDER') await socket.join(rooms.riders);
    if (user.role === 'RESTAURANT') {
      const owned = await prisma.restaurant.findMany({ where: { ownerId: user.id }, select: { id: true } });
      await socket.join(owned.map((r) => rooms.restaurant(r.id)));
    }

    socket.on('order:subscribe', async (orderId: unknown, ack?: Ack) => {
      try {
        const id = z.string().min(1).parse(orderId);
        assertCanView(await loadOrder(id), user);
        await socket.join(rooms.order(id));
        ack?.({ ok: true });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on('order:unsubscribe', async (orderId: unknown) => {
      if (typeof orderId === 'string') await socket.leave(rooms.order(orderId));
    });

    // Rider GPS stream (foreground). Throttle per socket to protect the server.
    let lastFix = 0;
    socket.on('rider:location', async (payload: unknown, ack?: Ack) => {
      if (user.role !== 'RIDER') return ack?.({ ok: false, error: 'Only riders can share location' });
      const now = Date.now();
      if (now - lastFix < 900) return ack?.({ ok: true });
      lastFix = now;
      const parsed = locationSchema.safeParse(payload);
      if (!parsed.success) return ack?.({ ok: false, error: 'Invalid location' });
      try {
        await recordRiderLocation(user.id, parsed.data);
        ack?.({ ok: true });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });
  });

  return io;
}
