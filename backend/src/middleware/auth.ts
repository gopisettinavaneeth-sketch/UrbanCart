import type { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';
import { HttpError, type AuthRequest } from '../types.js';

const jwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new HttpError(500, 'Server authentication is not configured. Set JWT_SECRET to at least 32 characters.');
  return secret;
};

export function signToken(user: { id: number; name: string; email: string; role: 'customer' | 'admin' }) {
  const expiresIn = (process.env.JWT_EXPIRES_IN ?? '7d') as jwt.SignOptions['expiresIn'];
  return jwt.sign({ sub: user.id, name: user.name, email: user.email, role: user.role }, jwtSecret(), { expiresIn });
}

export function requireAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) return next(new HttpError(401, 'Please sign in to continue.'));
  try {
    const payload = jwt.verify(header.slice(7), jwtSecret());
    if (typeof payload === 'string' || typeof payload.sub !== 'string' && typeof payload.sub !== 'number') throw new Error('Invalid token');
    const role = payload.role;
    if (role !== 'customer' && role !== 'admin') throw new Error('Invalid token role');
    req.user = { id: Number(payload.sub), name: String(payload.name), email: String(payload.email), role };
    next();
  } catch { next(new HttpError(401, 'Your session has expired. Please sign in again.')); }
}

export function requireAdmin(req: AuthRequest, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') return next(new HttpError(403, 'Administrator access is required.'));
  next();
}