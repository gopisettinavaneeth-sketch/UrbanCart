export type Category = 'Fashion' | 'Electronics' | 'Accessories' | 'Home';
export interface Product { id: number; name: string; description: string; category: Category; price: number; image_url: string; stock: number; rating: number; featured: number; }
export interface User { id: number; name: string; email: string; role: 'customer' | 'admin'; }
export interface CartItem { product_id: number; quantity: number; name: string; price: number; image_url: string; stock: number; }
export interface OrderItem { product_name: string; quantity: number; unit_price: number; image_url?: string; }
export interface Order { id: number; total: number; shipping: number; status: string; address: string; created_at: string; items: OrderItem[]; }