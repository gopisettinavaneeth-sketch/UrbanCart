# UrbanCart

**Good things. Better living.**

UrbanCart is a full-stack shopping website built as a college mini-project practical submission. Customers can discover products, create an account, manage a persistent shopping bag, place simulated orders, and review order history. Administrators can manage inventory and see store statistics.

## Objectives

- Demonstrate a React and TypeScript frontend connected to a REST API.
- Implement secure account registration, login, JWT sessions, and role-based admin access.
- Persist users, products, carts, inventory, and orders in MongoDB Atlas.
- Validate input, enforce stock limits, and place orders transactionally.
- Provide a responsive storefront and an administrator inventory workflow.

## Technology

- Frontend: React 18, TypeScript, Vite, CSS, Lucide React.
- Backend: Node.js, Express 4, TypeScript, Zod 4.
- Database: MongoDB Atlas via the official MongoDB Node.js driver.
- Security: bcryptjs password hashing, JWT, Helmet, CORS allowlist, and rate limiting.

Use a current Node.js LTS release (Node 22 or newer). Create a MongoDB Atlas cluster and allow your development IP address in Atlas Network Access. Keep the database username/password in `backend/.env`; never commit credentials.

## Features

- Responsive home page, product catalogue, detail modal, search, category filters, and price sorting.
- Customer registration, sign-in, persistent JWT session, and sign-out.
- Persisted shopping bag with quantity changes, remove action, subtotal, and shipping calculation.
- Checkout with a delivery address and simulated payment-free order placement.
- Stock verification and inventory decrement in the same MongoDB transaction as order creation (Atlas transaction support is required).
- Customer order history and a dedicated order confirmation state.
- Admin dashboard with product/customer/order/revenue totals and product create, edit, and delete operations.
- Toast feedback, loading states, empty states, confirmation prompts, and API error messages.
- Seeded sample products and an optional first-run administrator account.

## Architecture

```text
frontend/
  src/
    services/       typed fetch client and JWT storage
    App.tsx         storefront screens and workflows
    styles.css      responsive UrbanCart design system
    types.ts        shared frontend data contracts
backend/
  src/
    controllers/    request handling and validation
    middleware/    auth, role checks, and error responses
    routes/         REST endpoint mapping
    services/       transactional order operations
   db.ts           Atlas connection, indexes, seed data, and admin bootstrap
   models.ts       MongoDB document contracts
    server.ts       Express configuration and startup
```

The frontend uses `VITE_API_URL` for the API origin. During Vite development, `/api` is also proxied to `http://localhost:4000`. The backend owns all business rules and persistence; frontend totals are display-only and are recalculated from database prices at checkout.

## Database

MongoDB creates these collections and indexes at startup. Public IDs remain numeric for compatibility with the frontend; a counters collection allocates unique IDs.

- `users`: unique email, password hash, and `customer` or `admin` role.
- `products`: category, price, URL image, stock, rating, and featured ranking.
- `cart_items`: unique user/product pair and positive quantity.
- `orders`: customer, delivery address, status, shipping, total, and timestamp.
- `order_items`: immutable product-name/price/image snapshots and quantity for each order.

Sample products are inserted when the `products` collection is empty. MongoDB database name defaults to `urbancart` and can be changed with `MONGODB_DATABASE`. Existing local SQLite data is not automatically copied to Atlas; only sample products are seeded into an empty Atlas database.

## Run Locally in VS Code

1. Install Node.js LTS (Node 22 or newer) from the official Node.js installer. Restart VS Code after installation and check `node --version` and `npm --version` in its terminal.
2. Open the UrbanCart project folder in VS Code.
3. In the project terminal, install dependencies:

   ```powershell
   npm install
   ```

4. Copy the backend environment example and set a private JWT secret and admin password:

   ```powershell
   if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
   ```

   Edit `backend/.env` and add `MONGODB_URI=mongodb+srv://<db_username>:<db_password>@urbancart.vvjzyhb.mongodb.net/?retryWrites=true&w=majority&appName=UrbanCart`. Replace both placeholders with the database credentials from Atlas. If the password contains reserved URI characters, percent-encode them. Replace `JWT_SECRET` with a random value at least 32 characters long and change `ADMIN_PASSWORD` before starting. The initial admin is created only when the configured email is not already in the database.
5. Create the frontend environment file (optional for local development because Vite has an `/api` proxy; useful to see the explicit API URL):

   ```powershell
   if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
   ```

6. Start the API in one VS Code terminal:

   ```powershell
   npm run dev:api
   ```

   The API connects to Atlas, creates indexes, seeds sample products if needed, and listens on `http://localhost:4000`.
7. Start the web app in a second terminal:

   ```powershell
   npm run dev:web
   ```

   Open `http://localhost:5173`.

For a single command that runs both development servers, use `npm run dev` from the project root.

## Admin Sign-In

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` before first startup. Sign into the storefront with those values, then choose **Admin sign in** in the footer to open the dashboard. The admin account is created in Atlas only if that email is not already present. If it already exists as a customer, update its role through a trusted database administration workflow.

## API Endpoints

All routes are prefixed with `/api`. Private routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Health check |
| POST | `/auth/register` | Public | Create customer account |
| POST | `/auth/login` | Public | Sign in and receive JWT |
| GET | `/auth/me` | Signed in | Read current account |
| GET | `/products` | Public | Product list; optional `search` and `category` query |
| GET | `/products/:id` | Public | Product detail |
| GET | `/cart` | Customer | Read shopping bag |
| POST | `/cart` | Customer | Add `{ "productId": 1, "quantity": 1 }` |
| PATCH | `/cart/:productId` | Customer | Set `{ "quantity": 2 }` (zero removes item) |
| DELETE | `/cart/:productId` | Customer | Remove item |
| POST | `/orders` | Customer | Place order with `{ "address": "..." }` |
| GET | `/orders/my` | Customer | Read order history |
| GET | `/orders/:id` | Owner or admin | Read one order |
| GET | `/admin/stats` | Admin | Product, customer, order, and revenue totals |
| POST | `/admin/products` | Admin | Create product |
| PUT | `/admin/products/:id` | Admin | Update product |
| DELETE | `/admin/products/:id` | Admin | Delete product |

Product create/update JSON fields: `name`, `description`, `category` (`Fashion`, `Electronics`, `Accessories`, or `Home`), `price`, `image_url` (valid URL), and `stock`. Optional fields are `rating` and `featured`.

## Testing

Compile both packages and create a production frontend bundle:

```powershell
npm run build
```

Basic API checks from PowerShell:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
Invoke-RestMethod http://localhost:4000/api/products
```

Register, sign in, and use the returned token for a protected request:

```powershell
$account = @{ name = 'Demo Customer'; email = 'demo@example.com'; password = 'DemoPass123!' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/auth/register -ContentType 'application/json' -Body $account

$login = @{ email = 'demo@example.com'; password = 'DemoPass123!' } | ConvertTo-Json
$session = Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/auth/login -ContentType 'application/json' -Body $login
$headers = @{ Authorization = "Bearer $($session.token)" }
Invoke-RestMethod -Uri http://localhost:4000/api/cart -Headers $headers
```

The UI is the recommended end-to-end check for catalogue search, authentication, cart changes, stock-aware checkout, order history, and admin product management. Images are served by Unsplash URLs and therefore require an internet connection to display.

## Deployment

Deployment has not been performed. Provider-generated service URLs are only known after creating the services; do not assume or publish placeholder URLs as real ones.

### Backend on Render

- Create a Render **Web Service** from this repository and set its root directory to `backend`.
- Build command: `npm install && npm run build`.
- Start command: `npm run start`.
- Set `NODE_ENV=production`, `JWT_SECRET` (unique random secret, 32+ characters), `JWT_EXPIRES_IN=7d`, `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` in Render environment settings.
- Set `MONGODB_URI` and `MONGODB_DATABASE=urbancart` in Render environment settings. Use an Atlas cluster with network access configured for the Render service. Atlas hosts persistence, so a Render disk is not needed for application data.
- After Vercel provides the frontend's actual production domain, set `CLIENT_ORIGIN` to that exact origin. Multiple allowed origins can be comma-separated.
- The service listens on Render's `PORT` environment variable. Verify `/api/health` after deployment.

### Frontend on Vercel

- Import the repository as a Vercel project and set the project root directory to `frontend`.
- Build command: `npm run build`; output directory: `dist`.
- Set `VITE_API_URL` to the actual deployed backend origin followed by `/api` (for example, use the value Render actually gives you; do not keep the local URL).
- Redeploy after setting environment variables. Then update Render's `CLIENT_ORIGIN` with the exact Vercel origin and redeploy/restart the backend.

## Troubleshooting

- **MongoDB connection fails:** verify the Atlas username/password, percent-encode special characters in the password, allow your current IP in Atlas Network Access, and ensure the database user has read/write permissions.
- **The storefront says it cannot connect:** confirm the API terminal is running and `http://localhost:4000/api/health` returns `status: ok`. Check that `VITE_API_URL` is correct, then restart Vite after editing `.env`.
- **CORS error in production:** set `CLIENT_ORIGIN` to the exact frontend origin (scheme and hostname, no path), and set Vercel's `VITE_API_URL` to the backend `/api` origin.
- **Admin dashboard is forbidden:** ensure you signed in with the configured admin account and that the user has the `admin` role. Admin credentials only seed a new user when the configured email is absent.
- **JWT configuration error:** provide a private `JWT_SECRET` of at least 32 characters and restart the API.
- **Order checkout transaction is unsupported:** use a MongoDB Atlas replica set or sharded cluster; standalone MongoDB servers do not support the multi-document transaction checkout requires.

## Screenshot Checklist

Capture these screens for the practical submission:

1. Homepage and hero section.
2. Product catalogue with search/category filters.
3. Product details modal.
4. Login and registration.
5. Shopping cart with quantities and totals.
6. Checkout delivery form.
7. Order confirmation.
8. Order history.
9. Admin dashboard and statistics.
10. Product management/inventory list.
