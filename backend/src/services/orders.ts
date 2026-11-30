import { cartItems, client, nextId, orderItems, orders, products } from '../db.js';
import type { OrderDocument } from '../models.js';
import { HttpError } from '../types.js';

export async function placeOrder(userId: number, address: string): Promise<OrderDocument> {
  const session = client.startSession();
  let placedOrder: OrderDocument | undefined;
  try {
    await session.withTransaction(async () => {
      const cart = await cartItems.find({ user_id: userId }, { session }).toArray();
      if (!cart.length) throw new HttpError(400, 'Your bag is empty. Add something before checking out.');
      const productIds = cart.map((item) => item.product_id);
      const productRows = await products.find({ id: { $in: productIds } }, { session }).toArray();
      const productMap = new Map(productRows.map((product) => [product.id, product]));
      const lineItems = cart.map((item) => {
        const product = productMap.get(item.product_id);
        if (!product || item.quantity > product.stock) throw new HttpError(409, `${product?.name ?? 'An item'} does not have enough stock. Please update your bag.`);
        return { product, quantity: item.quantity };
      });
      const subtotal = lineItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
      const shipping = subtotal >= 1999 ? 0 : 99;
      const order: OrderDocument = {
        id: await nextId('orders', session), user_id: userId,
        total: Math.round((subtotal + shipping) * 100) / 100, shipping,
        address, status: 'confirmed', created_at: new Date().toISOString(),
      };
      await orders.insertOne(order, { session });
      for (const { product, quantity } of lineItems) {
        const stockResult = await products.updateOne({ id: product.id, stock: { $gte: quantity } }, { $inc: { stock: -quantity } }, { session });
        if (!stockResult.modifiedCount) throw new HttpError(409, `${product.name} just sold out. Please refresh your bag.`);
        await orderItems.insertOne({
          id: await nextId('order_items', session), order_id: order.id,
          product_id: product.id, product_name: product.name, quantity,
          unit_price: product.price, image_url: product.image_url,
        }, { session });
      }
      await cartItems.deleteMany({ user_id: userId }, { session });
      placedOrder = order;
    });
  } finally { await session.endSession(); }
  if (!placedOrder) throw new HttpError(500, 'Order could not be completed.');
  return placedOrder;
}

export async function getOrderWithItems(orderId: number) {
  const order = await orders.findOne({ id: orderId });
  if (!order) return undefined;
  const items = await orderItems.find({ order_id: orderId }, { projection: { _id: 0, product_name: 1, quantity: 1, unit_price: 1, image_url: 1 } }).toArray();
  return { ...order, items };
}
