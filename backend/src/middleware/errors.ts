import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../types.js';

export const notFound: RequestHandler = (_req, res) => { res.status(404).json({ message: 'That API route does not exist.' }); };
export const asyncHandler = (handler: RequestHandler): RequestHandler => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) return res.status(400).json({ message: error.issues[0]?.message ?? 'Please check the submitted information.' });
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message });
  if (error && typeof error === 'object' && 'code' in error && error.code === 11000) return res.status(409).json({ message: 'An account with that email already exists.' });
  console.error(error);
  return res.status(500).json({ message: 'Something went wrong on our end.' });
};