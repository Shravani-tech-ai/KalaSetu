# KalaSetu

KalaSetu is a small marketplace and learning space for Indian folk art. Buyers can discover art forms, shop from artisans, enroll in short lessons and order materials. Artisans manage their listings and earnings; admins review artisan applications.

The app uses React, Vite, Tailwind CSS, React Router, Express, Prisma, SQLite and JWT authentication. Payments are simulated for this MVP.

## Run locally

### Requirements

- Node.js 20 or newer
- npm 10 or newer

From the repository root, install dependencies and create the local environment file:

```powershell
npm install
Copy-Item server/.env.example server/.env
```

Set a private value for `JWT_SECRET` in `server/.env`. Then generate Prisma Client, create/update the SQLite database, seed sample accounts and run both apps:

```powershell
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:5173>. The API health check is <http://localhost:4000/api/health>. Use Ctrl+C in the terminal to stop both servers.

SQLite is stored in `server/prisma/dev.db`; you do not need to install or configure a database server. After changing `schema.prisma`, rerun `npm run db:generate` and `npm run db:migrate`.

## Demo accounts

All seeded accounts use password `KalaSetu123!`:

| Role | Email |
| --- | --- |
| Buyer and learner | `learner@kalasetu.in` |
| Artisan | `sita@kalasetu.in` |
| Admin | `admin@kalasetu.in` |

Other artisan accounts: `ramesh@kalasetu.in` and `lakshmi@kalasetu.in`.

## Try the main flows

1. Open **Discover** and choose Madhubani, Warli, Pattachitra or Bidri.
2. Open **Shop**, filter by art form or price, and add an artwork to the cart.
3. Sign in as `learner@kalasetu.in`, then pay from the cart. The order is marked paid by the mock checkout.
4. Open **Learn**, enroll in a course, and visit **My learning** to watch lessons and mark progress.
5. Visit **Materials** or buy a recommended course and kit bundle for the 10% discount.
6. Sign in as an artisan to manage listings, courses, kits, orders and earnings. New artisan signups remain pending until an admin approves them.
7. Sign in as admin to review pending artisan applications and see all orders.

## Project layout

- `client/` — React pages, Tailwind styles, language labels, auth state and API helper.
- `server/src/routes/` — REST routes for auth, catalog, checkout, learning, artisans and admin.
- `server/src/lib/` — shared Prisma client and small validation helpers.
- `server/prisma/schema.prisma` — marketplace data model; SQLite is the local provider.
- `server/prisma/seed.js` — repeatable demo data and credentials.
- `server/uploads/` — local image paths can be served from `/uploads`. Add image files here when ready.

## API reference

All endpoints are prefixed with `/api`. Protected routes expect `Authorization: Bearer <token>` from the login/register response.

### Auth and discovery

- `GET /health`
- `POST /auth/register` — buyer or artisan signup; admin signup is disabled.
- `POST /auth/login`
- `GET /me`
- `GET /art-forms`, `GET /art-forms/:slug`
- `GET /products?artForm=madhubani&minPrice=500&maxPrice=3000`
- `GET /products/:id`, `POST /products`, `PUT /products/:id`
- `GET /artisans/:id`
- `GET /courses`, `GET /courses/:id`
- `GET /kits`

### Buyer and learner

- `POST /checkout` — mock-paid checkout. Send `items` with type `PRODUCT`, `KIT`, `COURSE`, or `BUNDLE` and catalog IDs.
- `GET /orders`, `GET /orders/:id`
- `POST /courses/:id/enroll` — one-click course enrollment with mock checkout.
- `GET /learning`
- `POST /lessons/:id/progress` — set `{ "completed": true }` after watching.

### Artisan

- `GET /artisan/dashboard`
- `PUT /artisan/profile`
- `POST /products`, `PUT /products/:id`
- `POST /artisan/courses` — create a course and its lessons.
- `POST /artisan/kits`
- `POST /artisan/courses/:courseId/kits/:kitId` — link a kit to a course with a discount (defaults to 10%).
- `PATCH /artisan/orders/:id/status` — mark a paid shipment `SHIPPED` or `DELIVERED`.

### Admin

- `GET /admin/artisans/pending`
- `POST /admin/artisans/:id/approve` — body `{ "approved": true }`; false declines the application.
- `GET /admin/orders`

## MVP notes

- The default artisan commission is 10%. Each paid order item stores the commission rate and seller earning snapshot.
- Bundle checkout applies the linked discount and splits the discounted amount between the course and kit seller lines.
- Mock checkout marks orders paid immediately. `server/src/routes/orders.js` keeps payment behind a small service function for a future Razorpay adapter.
- The Hindi toggle translates navigation and a few key labels; most informational content remains English.
- Seed videos use a demonstration YouTube embed URL. Art images are local path placeholders, so place matching files in `server/uploads/` or replace the paths with your own images.
- The Prisma data model is written to make a future PostgreSQL provider change straightforward; update the datasource and connection string when moving databases.
