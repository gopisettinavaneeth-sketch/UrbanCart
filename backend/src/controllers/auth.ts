import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { nextId, users } from '../db.js';
import type { UserDocument } from '../models.js';
import { signToken } from '../middleware/auth.js';
import { HttpError, type AuthRequest } from '../types.js';

const emailSchema = z.string().trim().email().max(254);
const registerSchema = z.object({ name: z.string().trim().min(2).max(100), email: emailSchema, password: z.string().min(8).max(128) });
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
export async function register(req: Request, res: Response) {
  const input = registerSchema.parse(req.body);
  const user = { id: await nextId('users'), name: input.name, email: input.email.toLowerCase(), role: 'customer' as const };
  await users.insertOne({ ...user, password_hash: await bcrypt.hash(input.password, 12), created_at: new Date().toISOString() });
  res.status(201).json({ user, token: signToken(user) });
}

export async function login(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);
  const user = await users.findOne({ email: input.email.toLowerCase() }) as UserDocument | null;
  if (!user || !await bcrypt.compare(input.password, user.password_hash)) throw new HttpError(401, 'Email or password is incorrect.');
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.json({ user: safeUser, token: signToken(safeUser) });
}

export function me(req: AuthRequest, res: Response) { res.json({ user: req.user }); }