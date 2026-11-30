import type { Response } from 'express';
import { z } from 'zod';
import { cartItems, client, nextId, products } from '../db.js';
import { HttpError, type AuthRequest } from '../types.js';

const productIdSchema = z.coerce.number().int().positive();
const addSchema = z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive().max(99).default(1) });
const updateSchema = z.object({ quantity: z.number().int().min(0).max(99) });

export async function getCart(req: AuthRequest, res: Response) {
  const rows = await cartItems.find({ user_id: req.user!.id }).sort({ id: 1 }).toArray();
  const productRows = await products.find({ id: { $in: rows.map((row) => row.product_id) } }).toArray();
  const productMap = new Map(productRows.map((product) => [product.id, product]));
  const items = rows.flatMap((row) => {
    const product = productMap.get(row.product_id);
    return product ? [{ product_id: row.product_id, quantity: row.quantity, name: product.name, price: product.price, image_url: product.image_url, stock: product.stock }] : [];
  });
  res.json({ items });
}

export async function addToCart(req: AuthRequest, res: Response) {
  const { productId, quantity } = addSchema.parse(req.body);
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      const product = await products.findOne({ id: productId }, { session });
      if (!product) throw new HttpError(404, 'Product not found.');
      const current = await cartItems.findOne({ user_id: req.user!.id, product_id: productId }, { session });
      if ((current?.quantity ?? 0) + quantity > product.stock) throw new HttpError(409, 'There is not enough stock for that quantity.');
      if (current) await cartItems.updateOne({ id: current.id }, { $inc: { quantity } }, { session });
      else await cartItems.insertOne({ id: await nextId('cart_items', session), user_id: req.user!.id, product_id: productId, quantity, created_at: new Date().toISOString() }, { session });
    });
  } finally { await session.endSession(); }
  res.status(201).json({ message: 'Added to bag.' });
}

export async function updateCartItem(req: AuthRequest, res: Response) {
  const productId = productIdSchema.parse(req.params.productId);
  const { quantity } = updateSchema.parse(req.body);
  if (!quantity) {
    const removed = await cartItems.deleteOne({ user_id: req.user!.id, product_id: productId });
    if (!removed.deletedCount) throw new HttpError(404, 'That item is not in your bag.');
    return res.status(204).end();
  }
  const product = await products.findOne({ id: productId }, { projection: { stock: 1 } });
  if (!product) throw new HttpError(404, 'Product not found.');
  if (quantity > product.stock) throw new HttpError(409, 'There is not enough stock for that quantity.');
  const result = await cartItems.updateOne({ user_id: req.user!.id, product_id: productId }, { $set: { quantity } });
  if (!result.matchedCount) throw new HttpError(404, 'That item is not in your bag.');
  res.json({ message: 'Bag updated.' });
}

export async function removeCartItem(req: AuthRequest, res: Response) {
  const result = await cartItems.deleteOne({ user_id: req.user!.id, product_id: productIdSchema.parse(req.params.productId) });
  if (!result.deletedCount) throw new HttpError(404, 'That item is not in your bag.');
  res.status(204).end();
}