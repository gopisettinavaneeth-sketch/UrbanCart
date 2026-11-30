import bcrypt from 'bcryptjs';
import { MongoClient } from 'mongodb';
import type { Collection } from 'mongodb';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HttpError } from './types.js';
import type { CartDocument, CounterDocument, OrderDocument, OrderItemDocument, ProductDocument, UserDocument } from './models.js';

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(backendDirectory, '.env') });
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is required. Add your MongoDB Atlas connection string to backend/.env.');

export const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
export const database = client.db(process.env.MONGODB_DATABASE ?? 'urbancart');
export const users: Collection<UserDocument> = database.collection('users');
export const products: Collection<ProductDocument> = database.collection('products');
export const cartItems: Collection<CartDocument> = database.collection('cart_items');
export const orders: Collection<OrderDocument> = database.collection('orders');
export const orderItems: Collection<OrderItemDocument> = database.collection('order_items');
const counters: Collection<CounterDocument> = database.collection('counters');

export async function nextId(sequence: string, session?: import('mongodb').ClientSession): Promise<number> {
  const counter = await counters.findOneAndUpdate(
    { _id: sequence },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: 'after', session },
  );
  if (!counter) throw new HttpError(500, 'Could not allocate a record ID.');
  return counter.value;
}

const sampleProducts: Array<Omit<ProductDocument, 'id' | 'created_at'>> = [
  { name: 'Linen Weekend Tote', description: 'A sturdy, soft-washed linen carryall with room for all the little things.', category: 'Fashion', price: 1299, image_url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=82', stock: 24, rating: 4.9, featured: 2 },
  { name: 'Ceramic Pour-over Set', description: 'A beautifully balanced stoneware dripper and cup for a slower morning ritual.', category: 'Home', price: 1899, image_url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=82', stock: 18, rating: 4.8, featured: 2 },
  { name: 'Everyday Wireless Headphones', description: 'Clear, warm sound and a comfortable fit for wherever the day takes you.', category: 'Electronics', price: 3499, image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=82', stock: 12, rating: 4.7, featured: 0 },
  { name: 'Pebble Leather Card Case', description: 'A slim, responsibly sourced leather card case that gets better with time.', category: 'Accessories', price: 899, image_url: 'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=82', stock: 31, rating: 4.8, featured: 1 },
  { name: 'Sculpted Table Lamp', description: 'A softly sculpted, warm-glow lamp that makes any corner feel considered.', category: 'Home', price: 4999, image_url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=82', stock: 7, rating: 4.9, featured: 2 },
  { name: 'Classic Court Sneakers', description: 'An easy everyday silhouette in responsibly sourced leather and recycled lining.', category: 'Fashion', price: 2999, image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=82', stock: 15, rating: 4.6, featured: 0 },
  { name: 'Pocket Bluetooth Speaker', description: 'A compact, travel-ready speaker with thoughtful sound and all-day battery.', category: 'Electronics', price: 1999, image_url: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=82', stock: 20, rating: 4.7, featured: 1 },
  { name: 'Handwoven Market Basket', description: 'A lightweight woven basket made for market mornings and slow weekends.', category: 'Accessories', price: 1199, image_url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=82', stock: 14, rating: 4.9, featured: 0 },
  { name: 'Cloud Cotton Throw', description: 'A generous, breathable cotton throw for the sofa, the bed, or the long way home.', category: 'Home', price: 2299, image_url: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=82', stock: 9, rating: 4.8, featured: 1 },
  { name: 'Minimalist Watch', description: 'An understated, water-resistant timepiece with a brushed steel case.', category: 'Accessories', price: 4499, image_url: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=900&q=82', stock: 11, rating: 4.6, featured: 0 },
  { name: 'Everyday Overshirt', description: 'A relaxed cotton overshirt with considered details and room to layer.', category: 'Fashion', price: 2199, image_url: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=82', stock: 13, rating: 4.8, featured: 1 },
  { name: 'Compact Film Camera', description: 'A simple point-and-shoot camera for the moments worth keeping.', category: 'Electronics', price: 5999, image_url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=82', stock: 6, rating: 4.7, featured: 0 },
];

export async function initializeDatabase(): Promise<void> {
  await client.connect();
  console.log(`MongoDB connected successfully (database: ${database.databaseName}).`);
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    products.createIndex({ category: 1 }),
    cartItems.createIndex({ user_id: 1, product_id: 1 }, { unique: true }),
    orders.createIndex({ user_id: 1, created_at: -1 }),
    orderItems.createIndex({ order_id: 1 }),
  ]);

  if (await products.estimatedDocumentCount() === 0) {
    const now = new Date().toISOString();
    await products.insertMany(sampleProducts.map((product, index) => ({ ...product, id: index + 1, created_at: now })));
    await counters.updateOne({ _id: 'products' }, { $max: { value: sampleProducts.length } }, { upsert: true });
  }

  const legacySamplePrices: Array<[number, string, number]> = [
    [1299, 'Linen Weekend Tote', 38], [1899, 'Ceramic Pour-over Set', 54],
    [3499, 'Everyday Wireless Headphones', 89], [899, 'Pebble Leather Card Case', 32],
    [4999, 'Sculpted Table Lamp', 126], [2999, 'Classic Court Sneakers', 78],
    [1999, 'Pocket Bluetooth Speaker', 64], [1199, 'Handwoven Market Basket', 46],
    [2299, 'Cloud Cotton Throw', 72], [4499, 'Minimalist Watch', 115],
    [2199, 'Everyday Overshirt', 92], [5999, 'Compact Film Camera', 148],
  ];
  await Promise.all(legacySamplePrices.map(([price, name, legacyPrice]) => products.updateOne({ name, price: legacyPrice }, { $set: { price } })));

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword && adminPassword.length >= 8 && !await users.findOne({ email: adminEmail })) {
    const id = await nextId('users');
    await users.insertOne({ id, name: process.env.ADMIN_NAME ?? 'UrbanCart Admin', email: adminEmail, password_hash: await bcrypt.hash(adminPassword, 12), role: 'admin', created_at: new Date().toISOString() });
  }
}
