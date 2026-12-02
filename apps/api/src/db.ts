import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';
import { env } from './env.js';

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

/** Single shared Prisma client (one connection pool per process). */
export const prisma = new PrismaClient({ adapter });

export * from './generated/prisma/client.js';
