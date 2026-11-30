import type { Request, Response } from 'express';
import { z } from 'zod';
import { cartItems, client, nextId, orderItems, orders, products, users } from '../db.js';
import type { ProductDocument } from '../models.js';
import { HttpError } from '../types.js';

const idSchema = z.coerce.number().int().positive();
const productSchema = z.object({ name: z.string().trim().min(2).max(140), description: z.string().trim().min(5).max(2000), category: z.enum(['Fashion', 'Electronics', 'Accessories', 'Home']), price: z.number().positive().max(1000000), image_url: z.string().url().max(2048), stock: z.number().int().min(0).max(100000), rating: z.number().min(0).max(5).optional(), featured: z.number().int().min(0).max(2).optional() });

export async function listProducts(req: Request, res: Response) {
  const search = z.string().max(120).optional().parse(req.query.search ?? req.query.q);
  const category = z.enum(['Fashion', 'Electronics', 'Accessories', 'Home']).optional().parse(req.query.category);
  const filter = {
    ...(category ? { category } : {}),
    ...(search ? { $or: [{ name: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }, { description: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }] } : {}),
  };
  const rows = await products.find(filter).sort({ featured: -1, id: 1 }).toArray();
  res.json({ products: rows });
}

export async function getProduct(req: Request, res: Response) {
  const product = await products.findOne({ id: idSchema.parse(req.params.id) });
  if (!product) throw new HttpError(404, 'Product not found.');
  res.json({ product });
}

export async function createProduct(req: Request, res: Response) {
  const product = productSchema.parse(req.body);
  const document: ProductDocument = { ...product, id: await nextId('products'), rating: product.rating ?? 4.8, featured: product.featured ?? 0, created_at: new Date().toISOString() };
  await products.insertOne(document);
  res.status(201).json({ product: document });
}

export async function updateProduct(req: Request, res: Response) {
  const id = idSchema.parse(req.params.id);
  const product = productSchema.parse(req.body);
  const { rating, featured, ...editable } = product;
  const updates = { ...editable, ...(rating === undefined ? {} : { rating }), ...(featured === undefined ? {} : { featured }) };
  const result = await products.findOneAndUpdate({ id }, { $set: updates }, { returnDocument: 'after' });
  if (!result) throw new HttpError(404, 'Product not found.');
  res.json({ product: result });
}

export async function deleteProduct(req: Request, res: Response) {
  const id = idSchema.parse(req.params.id);
  const session = client.startSession();
  try {
    let deleted = false;
    await session.withTransaction(async () => {
      const result = await products.deleteOne({ id }, { session });
      deleted = result.deletedCount > 0;
      if (deleted) {
        await cartItems.deleteMany({ product_id: id }, { session });
        await orderItems.updateMany({ product_id: id }, { $set: { product_id: null } }, { session });
      }
    });
    if (!deleted) throw new HttpError(404, 'Product not found.');
  } finally { await session.endSession(); }
  res.status(204).end();
}

export async function adminStats(_req: Request, res: Response) {
  const [productCount, customerCount, orderCount, revenueRows] = await Promise.all([
    products.countDocuments(), users.countDocuments({ role: 'customer' }), orders.countDocuments({ status: { $ne: 'cancelled' } }),
    orders.aggregate<{ total: number }>([{ $match: { status: { $ne: 'cancelled' } } }, { $group: { _id: null, total: { $sum: '$total' } } }]).toArray(),
  ]);
  res.json({ stats: { products: productCount, customers: customerCount, orders: orderCount, revenue: revenueRows[0]?.total ?? 0 } });
}