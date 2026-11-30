import type { Request } from 'express';

export interface AuthUser { id: number; name: string; email: string; role: 'customer' | 'admin'; }
export interface AuthRequest extends Request { user?: AuthUser; }
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); this.name = 'HttpError'; }
}