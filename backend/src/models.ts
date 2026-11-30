export interface UserDocument { id: number; name: string; email: string; password_hash: string; role: 'customer' | 'admin'; created_at: string; }
export interface ProductDocument { id: number; name: string; description: string; category: 'Fashion' | 'Electronics' | 'Accessories' | 'Home'; price: number; image_url: string; stock: number; rating: number; featured: number; created_at: string; }
export interface CartDocument { id: number; user_id: number; product_id: number; quantity: number; created_at: string; }
export interface OrderDocument { id: number; user_id: number; total: number; shipping: number; address: string; status: 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'; created_at: string; }
export interface OrderItemDocument { id: number; order_id: number; product_id: number | null; product_name: string; quantity: number; unit_price: number; image_url: string; }
export interface CounterDocument { _id: string; value: number; }
