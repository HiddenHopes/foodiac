import { createServer } from 'node:http';
import { env } from './env.js';
import { createApp } from './app.js';
import { initRealtime } from './realtime.js';
import { prisma } from './db.js';
import { startSimulator } from './services/simulator.js';

const app = createApp();
const server = createServer(app);
const io = initRealtime(server);

server.listen(env.PORT, '0.0.0.0', async () => {
  console.log(`🐦 Foodiac API listening on http://localhost:${env.PORT}`);
  await startSimulator().catch((e) => console.error('Simulator failed to start', e));
});

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down…`);
  io.close();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
