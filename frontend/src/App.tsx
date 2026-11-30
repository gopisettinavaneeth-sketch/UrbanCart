import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronLeft, Heart, Leaf, LockKeyhole, Menu, Minus, PackageCheck, Plus, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, UserRound, X } from 'lucide-react';
import { getToken, request, setToken } from './services/api';
import type { CartItem, Category, Order, Product, User } from './types';
import './confirmation.css';

const categories: Array<'All' | Category> = ['All', 'Fashion', 'Electronics', 'Accessories', 'Home'];
const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);
type Screen = 'shop' | 'cart' | 'checkout' | 'orders' | 'admin';

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<Screen>('shop');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [selected, setSelected] = useState<Product | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [orders, setOrders] = useState<Order[]>([]);
  const [recentOrder, setRecentOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [adminStats, setAdminStats] = useState<Record<string, number>>({});
  const [adminForm, setAdminForm] = useState({ name: '', description: '', category: 'Home', price: '', image_url: '', stock: '' });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [address, setAddress] = useState('');

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 3200); };
  const loadProducts = async () => { const result = await request<{ products: Product[] }>('/products'); setProducts(result.products); };
  const loadCart = async () => { if (!getToken()) { setCart([]); return; } try { const result = await request<{ items: CartItem[] }>('/cart'); setCart(result.items); } catch { setCart([]); } };

  useEffect(() => {
    loadProducts().catch(() => notify('Could not connect to UrbanCart. Start the backend and try again.'));
    if (getToken()) {
      request<{ user: User }>('/auth/me').then(({ user: current }) => { setUser(current); }).catch(() => setToken(null));
      loadCart();
    }
  }, []);

  const visibleProducts = useMemo(() => {
    let rows = products.filter((p) => (category === 'All' || p.category === category) && `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(search.toLowerCase()));
    if (sort === 'low') rows = [...rows].sort((a, b) => a.price - b.price);
    else if (sort === 'high') rows = [...rows].sort((a, b) => b.price - a.price);
    else rows = [...rows].sort((a, b) => b.featured - a.featured);
    return rows;
  }, [products, category, search, sort]);
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const shipping = subtotal === 0 || subtotal >= 1999 ? 0 : 99;
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);

  const addToCart = async (product: Product, quantity = 1) => {
    if (!user) { setAuthMode('login'); setAuthOpen(true); notify('Sign in to add items to your bag.'); return; }
    try { await request('/cart', { method: 'POST', body: JSON.stringify({ productId: product.id, quantity }) }); await loadCart(); notify(`${product.name} added to your bag.`); }
    catch (error) { notify(error instanceof Error ? error.message : 'Could not add item.'); }
  };
  const updateQuantity = async (productId: number, quantity: number) => {
    try { if (quantity < 1) await request(`/cart/${productId}`, { method: 'DELETE' }); else await request(`/cart/${productId}`, { method: 'PATCH', body: JSON.stringify({ quantity }) }); await loadCart(); }
    catch (error) { notify(error instanceof Error ? error.message : 'Could not update your bag.'); }
  };
  const authenticate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const result = await request<{ token: string; user: User }>(`/auth/${authMode}`, { method: 'POST', body: JSON.stringify(data) });
      setToken(result.token); setUser(result.user); setAuthOpen(false); await loadCart(); notify(`Welcome${authMode === 'register' ? ' to UrbanCart' : ' back'}, ${result.user.name.split(' ')[0]}.`);
    } catch (error) { notify(error instanceof Error ? error.message : 'Sign in failed.'); }
    finally { setBusy(false); }
  };
  const signOut = () => { setToken(null); setUser(null); setCart([]); setScreen('shop'); notify('You have signed out.'); };
  const loadOrders = async () => { try { const result = await request<{ orders: Order[] }>('/orders/my'); setOrders(result.orders); setRecentOrder(null); setScreen('orders'); } catch (error) { notify(error instanceof Error ? error.message : 'Could not load orders.'); } };
  const checkout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    try { const result = await request<{ order: Order }>('/orders', { method: 'POST', body: JSON.stringify({ address }) }); await loadCart(); setRecentOrder(result.order); setOrders([result.order, ...orders]); setScreen('orders'); notify(`Order #${result.order.id} placed. Thank you!`); }
    catch (error) { notify(error instanceof Error ? error.message : 'Checkout failed.'); }
    finally { setBusy(false); }
  };
  const openAdmin = async () => {
    if (user?.role !== 'admin') { setAuthMode('login'); setAuthOpen(true); notify('Administrator sign-in is required.'); return; }
    try { const result = await request<{ stats: Record<string, number> }>('/admin/stats'); setAdminStats(result.stats); setScreen('admin'); }
    catch (error) { notify(error instanceof Error ? error.message : 'Could not load dashboard.'); }
  };
  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    const payload = { ...adminForm, price: Number(adminForm.price), stock: Number(adminForm.stock) };
    try {
      await request(editingId ? `/admin/products/${editingId}` : '/admin/products', { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      setAdminForm({ name: '', description: '', category: 'Home', price: '', image_url: '', stock: '' }); setEditingId(null);
      await loadProducts(); const result = await request<{ stats: Record<string, number> }>('/admin/stats'); setAdminStats(result.stats); notify('Product saved.');
    } catch (error) { notify(error instanceof Error ? error.message : 'Could not save product.'); }
    finally { setBusy(false); }
  };
  const deleteProduct = async (product: Product) => {
    if (!window.confirm(`Remove ${product.name} from the catalogue?`)) return;
    try { await request(`/admin/products/${product.id}`, { method: 'DELETE' }); await loadProducts(); notify('Product removed.'); }
    catch (error) { notify(error instanceof Error ? error.message : 'Could not remove product.'); }
  };

  const navTo = (next: Screen) => { setScreen(next); setMobileMenu(false); if (next === 'cart') loadCart(); };
  const startEditing = (product: Product) => { setEditingId(product.id); setAdminForm({ name: product.name, description: product.description, category: product.category, price: String(product.price), image_url: product.image_url, stock: String(product.stock) }); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return <div className="site-shell">
    <div className="announcement"><span>Considered goods for everyday living</span><span className="announcement-right"><Leaf size={13} /> Free shipping on orders over ₹1,999</span></div>
    <header className="site-header">
      <button className="mobile-toggle icon-button" aria-label="Open menu" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={21} /></button>
      <button className="wordmark" onClick={() => navTo('shop')}><span className="brand-mark"><span></span><span></span><span></span></span>urban<span>cart</span></button>
      <nav className={mobileMenu ? 'main-nav is-open' : 'main-nav'}>
        <button className={screen === 'shop' ? 'nav-link active' : 'nav-link'} onClick={() => navTo('shop')}>Shop all</button>
        <button className="nav-link" onClick={() => { navTo('shop'); setCategory('Home'); }}>Home & living</button>
        <button className="nav-link" onClick={() => { navTo('shop'); setCategory('Fashion'); }}>Style</button>
        {user && <button className="nav-link" onClick={loadOrders}>My orders</button>}
      </nav>
      <div className="header-actions">
        <label className="search-box"><Search size={16} /><input value={search} onChange={(e) => { setSearch(e.target.value); setScreen('shop'); }} placeholder="Find something lovely" /><kbd>⌘ K</kbd></label>
        <button className="icon-button account-button" title={user ? `Signed in as ${user.name}` : 'Sign in'} onClick={() => user ? notify(`Signed in as ${user.name}`) : (setAuthMode('login'), setAuthOpen(true))}><UserRound size={19} /></button>
        <button className="bag-button" onClick={() => navTo('cart')} aria-label={`Shopping bag, ${itemCount} items`}><ShoppingBag size={19} /><span>Bag</span><b>{itemCount}</b></button>
      </div>
    </header>

    <main>
      {screen === 'shop' && <>
        <section className="hero">
          <div className="hero-copy"><span className="eyebrow"><Sparkles size={14} /> A little more intentional</span><h1>Good things.<br /><em>Better living.</em></h1><p>Useful, beautiful finds that make the everyday feel a little more like you.</p><button className="button button-dark" onClick={() => document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' })}>Explore the collection <ArrowRight size={17} /></button><div className="hero-proof"><div className="avatar-stack"><i>J</i><i>A</i><i>M</i><i>+</i></div><span><strong>4.9/5</strong> from 2,400+ happy homes</span></div></div>
          <div className="hero-visual"><img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85" alt="Calm, sunlit living room with thoughtful modern furnishings" /><div className="hero-sticker"><span>MADE FOR</span><b>the everyday</b><span>EST. WITH CARE</span></div><div className="hero-caption"><span>01 / 04</span><span>Spaces to slow down</span><ArrowUpRight size={15} /></div></div>
        </section>
        <section className="benefit-strip"><div><Leaf size={19} /><span><b>Thoughtfully chosen</b><small>Quality over quantity, always.</small></span></div><div><PackageCheck size={19} /><span><b>Made to make sense</b><small>Fair prices, lasting design.</small></span></div><div><Heart size={19} /><span><b>Good from the get-go</b><small>Easy returns, real people.</small></span></div></section>
        <section className="catalogue" id="catalogue"><div className="section-heading"><div><span className="eyebrow">A considered collection</span><h2>Find your next <em>favourite.</em></h2></div><button className="text-link" onClick={() => { setCategory('All'); setSearch(''); }}>View everything <ArrowRight size={16} /></button></div>
          <div className="catalogue-controls"><div className="category-tabs">{categories.map((item) => <button key={item} className={category === item ? 'category-tab selected' : 'category-tab'} onClick={() => setCategory(item)}>{item}</button>)}</div><label className="sort-select"><SlidersHorizontal size={15} /><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select><ChevronDown size={14} /></label></div>
          {visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product, index) => <article className="product-card" key={product.id} style={{ animationDelay: `${index * 45}ms` }}><button className="product-image" onClick={() => setSelected(product)}><img src={product.image_url} alt={product.name} loading="lazy" />{product.featured > 0 && <span className="product-badge">{product.featured > 1 ? 'Bestseller' : 'Just in'}</span>}<span className="quick-view">Quick view <ArrowUpRight size={14} /></span></button><div className="product-info"><div><p className="product-category">{product.category}</p><button className="product-name" onClick={() => setSelected(product)}>{product.name}</button></div><b className="product-price">{money(product.price)}</b></div><div className="product-bottom"><span className="rating">★★★★★ <small>({product.rating.toFixed(1)})</small></span><button className="add-button" onClick={() => addToCart(product)} aria-label={`Add ${product.name} to bag`}><Plus size={18} /></button></div></article>)}</div> : <div className="empty-results"><Search size={24} /><h3>Nothing found just yet.</h3><p>Try another search or browse the full collection.</p><button className="text-link" onClick={() => { setSearch(''); setCategory('All'); }}>Clear filters <ArrowRight size={15} /></button></div>}
        </section>
        <section className="editorial"><div className="editorial-image"><img src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85" alt="Warm, curated home decor and natural materials" /></div><div className="editorial-copy"><span className="eyebrow">A slower kind of shopping</span><h2>Keep what<br />feels <em>right.</em></h2><p>We believe the best things aren't the most things. Every piece in our collection earns its place, chosen for its considered design, everyday usefulness, and the way it makes a space feel.</p><button className="text-link" onClick={() => { setCategory('Home'); document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }); }}>Explore home & living <ArrowRight size={16} /></button></div></section>
      </>}

      {screen === 'cart' && <section className="page-section"><button className="back-link" onClick={() => navTo('shop')}><ChevronLeft size={16} /> Continue shopping</button><div className="page-heading"><span className="eyebrow">Your good things</span><h1>Your bag <em>({itemCount})</em></h1></div>{cart.length ? <div className="cart-layout"><div className="cart-list">{cart.map((item) => <div className="cart-row" key={item.product_id}><img src={item.image_url} alt={item.name} /><div className="cart-item-details"><b>{item.name}</b><span>{money(item.price)}</span><button className="remove-link" onClick={() => updateQuantity(item.product_id, 0)}>Remove</button></div><div className="quantity-control"><button onClick={() => updateQuantity(item.product_id, item.quantity - 1)} aria-label="Decrease quantity"><Minus size={14} /></button><span>{item.quantity}</span><button onClick={() => updateQuantity(item.product_id, item.quantity + 1)} aria-label="Increase quantity"><Plus size={14} /></button></div><b className="line-total">{money(item.price * item.quantity)}</b></div>)}</div><aside className="order-summary"><h3>Order summary</h3><div><span>Subtotal</span><b>{money(subtotal)}</b></div><div><span>Shipping</span><b>{shipping ? money(shipping) : 'Complimentary'}</b></div><div className="summary-total"><span>Total</span><b>{money(subtotal + shipping)}</b></div><small>Taxes included. Shipping calculated at checkout.</small><button className="button button-dark full-button" onClick={() => user ? navTo('checkout') : (setAuthOpen(true), setAuthMode('login'))}>Continue to checkout <ArrowRight size={17} /></button><p className="secure-note"><LockKeyhole size={13} /> Secure checkout. No payment details collected.</p></aside></div> : <div className="empty-state"><ShoppingBag size={32} /><h2>Your bag is taking a breather.</h2><p>Go find something that feels like you.</p><button className="button button-dark" onClick={() => navTo('shop')}>Explore the collection <ArrowRight size={16} /></button></div>}</section>}

      {screen === 'checkout' && <section className="page-section"><button className="back-link" onClick={() => navTo('cart')}><ChevronLeft size={16} /> Back to bag</button><div className="page-heading"><span className="eyebrow">Almost yours</span><h1>Delivery <em>details.</em></h1></div><div className="checkout-layout"><form className="checkout-form" onSubmit={checkout}><h3>Where should we send it?</h3><label>Full delivery address<textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city, state and postal code" required minLength={8} rows={4} /></label><p className="secure-note"><ShieldCheck size={15} /> Simulated secure checkout. No payment information is collected.</p><button className="button button-dark" disabled={busy || !cart.length}>{busy ? 'Placing order…' : 'Place your order'} <ArrowRight size={16} /></button></form><aside className="order-summary"><h3>In your bag</h3>{cart.map((item) => <div className="checkout-item" key={item.product_id}><span>{item.name} <small>× {item.quantity}</small></span><b>{money(item.price * item.quantity)}</b></div>)}<div><span>Shipping</span><b>{shipping ? money(shipping) : 'Complimentary'}</b></div><div className="summary-total"><span>Total</span><b>{money(subtotal + shipping)}</b></div></aside></div></section>}

      {screen === 'orders' && <section className="page-section"><button className="back-link" onClick={() => navTo('shop')}><ChevronLeft size={16} /> Back to shopping</button><div className="page-heading"><span className="eyebrow">A record of the good things</span><h1>{recentOrder ? 'Order confirmed.' : <>Your <em>orders.</em></>}</h1></div>{recentOrder && <div className="confirmation-banner"><span><Check size={19} /></span><div><b>Thank you. It’s officially on its way.</b><p>Order #{recentOrder.id} is confirmed. We’ve saved your delivery details and order summary below.</p></div><strong>{money(recentOrder.total)}</strong></div>}{orders.length ? <div className="orders-list">{orders.map((order) => <article className="order-card" key={order.id}><div className="order-card-head"><div><span>ORDER #{order.id}</span><b>{new Date(order.created_at).toLocaleDateString()}</b></div><span className="status-pill">{order.status}</span></div><div className="order-card-items">{order.items.map((item, index) => <span key={`${item.product_name}-${index}`}>{item.product_name} <small>×{item.quantity}</small></span>)}</div><div className="order-card-foot"><span>Shipping to {order.address}</span><b>{money(order.total)}</b></div></article>)}</div> : <div className="empty-state"><PackageCheck size={32} /><h2>No orders to show.</h2><p>Your next favourite is out there.</p><button className="button button-dark" onClick={() => navTo('shop')}>Browse the collection <ArrowRight size={16} /></button></div>}</section>}

      {screen === 'admin' && <section className="page-section admin-page"><button className="back-link" onClick={() => navTo('shop')}><ChevronLeft size={16} /> Back to store</button><div className="page-heading"><span className="eyebrow">UrbanCart / Operations</span><h1>Store <em>overview.</em></h1></div><div className="stats-grid">{[['Products', adminStats.products ?? 0], ['Customers', adminStats.customers ?? 0], ['Orders', adminStats.orders ?? 0], ['Revenue', money(adminStats.revenue ?? 0)]].map(([label, value]) => <div className="stat-tile" key={String(label)}><span>{label}</span><b>{value}</b></div>)}</div><div className="admin-layout"><form className="admin-form" onSubmit={saveProduct}><h3>{editingId ? 'Edit product' : 'Add a product'}</h3><label>Product name<input value={adminForm.name} onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })} required /></label><label>Description<textarea value={adminForm.description} onChange={(e) => setAdminForm({ ...adminForm, description: e.target.value })} required rows={3} /></label><div className="form-two"><label>Category<select value={adminForm.category} onChange={(e) => setAdminForm({ ...adminForm, category: e.target.value })}>{categories.slice(1).map((c) => <option key={c}>{c}</option>)}</select></label><label>Price<input type="number" min="0.01" step="0.01" value={adminForm.price} onChange={(e) => setAdminForm({ ...adminForm, price: e.target.value })} required /></label></div><div className="form-two"><label>Stock<input type="number" min="0" value={adminForm.stock} onChange={(e) => setAdminForm({ ...adminForm, stock: e.target.value })} required /></label><label>Image URL<input type="url" value={adminForm.image_url} onChange={(e) => setAdminForm({ ...adminForm, image_url: e.target.value })} required /></label></div><button className="button button-dark" disabled={busy}>{editingId ? 'Save changes' : 'Add product'} <Check size={16} /></button>{editingId && <button type="button" className="text-link" onClick={() => { setEditingId(null); setAdminForm({ name: '', description: '', category: 'Home', price: '', image_url: '', stock: '' }); }}>Cancel editing <X size={14} /></button>}</form><div className="inventory"><div className="inventory-head"><h3>Product inventory</h3><span>{products.length} items</span></div>{products.map((product) => <div className="inventory-row" key={product.id}><img src={product.image_url} alt="" /><div><b>{product.name}</b><span>{product.category} · {product.stock} in stock</span></div><strong>{money(product.price)}</strong><button className="inventory-action" onClick={() => startEditing(product)} aria-label={`Edit ${product.name}`}><SlidersHorizontal size={16} /></button><button className="inventory-action danger" onClick={() => deleteProduct(product)} aria-label={`Delete ${product.name}`}><X size={17} /></button></div>)}</div></div></section>}
    </main>

    <footer className="site-footer"><div className="footer-top"><div><button className="wordmark footer-brand" onClick={() => navTo('shop')}><span className="brand-mark"><span></span><span></span><span></span></span>urban<span>cart</span></button><p>Good things. Better living.<br />Thoughtful finds for everyday life.</p></div><div className="footer-links"><div><b>Explore</b><button onClick={() => navTo('shop')}>Shop all</button><button onClick={() => { navTo('shop'); setCategory('Home'); }}>Home & living</button><button onClick={() => { navTo('shop'); setCategory('Fashion'); }}>Style</button></div><div><b>Your account</b><button onClick={() => user ? loadOrders() : (setAuthMode('login'), setAuthOpen(true))}>My orders</button><button onClick={() => user ? signOut() : (setAuthMode('login'), setAuthOpen(true))}>{user ? 'Sign out' : 'Sign in'}</button>{user?.role === 'admin' && <button onClick={openAdmin}>Admin dashboard</button>}</div><div><b>For the shop</b><button onClick={openAdmin}>Admin sign in</button><span>Made for the everyday.</span></div></div></div><div className="footer-bottom"><span>© 2025 UrbanCart. Made with a little more care.</span><span>Good things, chosen well <Leaf size={13} /></span></div></footer>

    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><div className="product-modal" onClick={(e) => e.stopPropagation()}><button className="modal-close icon-button" onClick={() => setSelected(null)} aria-label="Close"><X size={20} /></button><img src={selected.image_url} alt={selected.name} /><div className="product-modal-copy"><p className="product-category">{selected.category} · ★ {selected.rating.toFixed(1)}</p><h2>{selected.name}</h2><b>{money(selected.price)}</b><p>{selected.description}</p><span className={selected.stock > 0 ? 'stock-note' : 'stock-note out'}>{selected.stock > 0 ? `${selected.stock} available` : 'Currently out of stock'}</span><button className="button button-dark full-button" disabled={!selected.stock} onClick={() => addToCart(selected)}>{selected.stock ? 'Add to bag' : 'Out of stock'} <ShoppingBag size={16} /></button></div></div></div>}
    {authOpen && <div className="modal-backdrop" onClick={() => setAuthOpen(false)}><div className="auth-modal" onClick={(e) => e.stopPropagation()}><button className="modal-close icon-button" onClick={() => setAuthOpen(false)} aria-label="Close"><X size={20} /></button><span className="eyebrow">Welcome to the good side</span><h2>{authMode === 'login' ? 'Good to see you.' : 'Make yourself at home.'}</h2><p>{authMode === 'login' ? 'Sign in to pick up where you left off.' : 'Create an account for a more personal shop.'}</p><form onSubmit={authenticate}>{authMode === 'register' && <label>Your name<input name="name" placeholder="First and last name" required minLength={2} /></label>}<label>Email address<input name="email" type="email" placeholder="you@example.com" required /></label><label>Password<input name="password" type="password" placeholder="At least 8 characters" required minLength={8} /></label><button className="button button-dark full-button" disabled={busy}>{busy ? 'One moment…' : authMode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={16} /></button></form><button className="auth-switch" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>{authMode === 'login' ? 'New around here? Create an account' : 'Already have an account? Sign in'}</button></div></div>}
    {toast && <div className="toast" role="status"><Check size={17} />{toast}</div>}
  </div>;
}