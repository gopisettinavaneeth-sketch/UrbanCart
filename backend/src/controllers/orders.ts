import type { Response } from 'express';
import { z } from 'zod';
import { orders } from '../db.js';
import { getOrderWithItems, placeOrder } from '../services/orders.js';
import { HttpError, type AuthRequest } from '../types.js';

const orderSchema = z.object({ address: z.string().trim().min(8).max(500) });
export async function createOrder(req: AuthRequest, res: Response) {
  const { address } = orderSchema.parse(req.body);
  const order = await placeOrder(req.user!.id, address);
  res.status(201).json({ order: await getOrderWithItems(order.id) });
}

export async function myOrders(req: AuthRequest, res: Response) {
  const rows = await orders.find({ user_id: req.user!.id }, { projection: { id: 1 } }).sort({ created_at: -1, id: -1 }).toArray();
  const customerOrders = await Promise.all(rows.map(({ id }) => getOrderWithItems(id)));
  res.json({ orders: customerOrders.filter((order) => order !== undefined) });
}

export async function getOrder(req: AuthRequest, res: Response) {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const row = await orders.findOne({ id }, { projection: { id: 1, user_id: 1 } });
  if (!row) throw new HttpError(404, 'Order not found.');
  if (row.user_id !== req.user!.id && req.user!.role !== 'admin') throw new HttpError(403, 'You cannot view that order.');
  res.json({ order: await getOrderWithItems(id) });
}