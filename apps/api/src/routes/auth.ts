import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { currentUser, requireAuth, signToken } from '../auth.js';
import { conflict, parse, unauthorized, notFound } from '../lib/http.js';

export const authRouter = Router();

const publicUser = { id: true, name: true, email: true, phone: true, role: true } as const;

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().transform((e) => e.toLowerCase()),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8).max(100),
  // Self sign-up is allowed for customers and riders; restaurant partners are onboarded by admins.
  role: z.enum(['CUSTOMER', 'RIDER']).default('CUSTOMER'),
});

authRouter.post('/register', async (req, res) => {
  const body = parse(registerSchema, req.body);
  const exists = await prisma.user.findUnique({ where: { email: body.email } });
  if (exists) throw conflict('An account with this email already exists');
  const user = await prisma.user.create({
    data: {
      name: body.name,
      email: body.email,
      phone: body.phone,
      role: body.role,
      passwordHash: await bcrypt.hash(body.password, 10),
    },
    select: publicUser,
  });
  res.status(201).json({ token: signToken(user), user });
});

const loginSchema = z.object({
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(1),
});

authRouter.post('/login', async (req, res) => {
  const body = parse(loginSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  if (!user || user.isBot || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw unauthorized('Wrong email or password');
  }
  const { id, name, email, phone, role } = user;
  res.json({ token: signToken(user), user: { id, name, email, phone, role } });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: currentUser(req).id }, select: publicUser });
  if (!user) throw notFound('User not found');
  res.json({ user });
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(20).optional(),
});

authRouter.patch('/me', requireAuth, async (req, res) => {
  const body = parse(updateSchema, req.body);
  const user = await prisma.user.update({ where: { id: currentUser(req).id }, data: body, select: publicUser });
  res.json({ user });
});
