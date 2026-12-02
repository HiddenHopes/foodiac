import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { corsOrigins, env } from './env.js';
import { errorHandler, notFoundHandler } from './lib/http.js';
import { prisma } from './db.js';
import { authRouter } from './routes/auth.js';
import { restaurantsRouter } from './routes/restaurants.js';
import { ordersRouter } from './routes/orders.js';
import { riderRouter } from './routes/rider.js';
import { partnerRouter } from './routes/partner.js';
import { geoRouter } from './routes/geo.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // behind Render/Fly/Koyeb proxies
  app.disable('x-powered-by');

  app.use(
    pinoHttp({
      level: env.NODE_ENV === 'production' ? 'info' : 'debug',
      transport: env.NODE_ENV === 'production' ? undefined : { target: 'pino-pretty', options: { singleLine: true } },
      autoLogging: { ignore: (req) => req.url === '/health' },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: corsOrigins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, time: new Date().toISOString() });
  });

  const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 50, standardHeaders: 'draft-8', legacyHeaders: false });

  app.use('/auth', authLimiter, authRouter);
  app.use('/restaurants', restaurantsRouter);
  app.use('/orders', ordersRouter);
  app.use('/rider', riderRouter);
  app.use('/partner', partnerRouter);
  app.use('/geo', geoRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
