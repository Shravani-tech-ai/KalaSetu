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
| Approved artisan | `sita@kalasetu.in` |
| Pending artisan | `ramesh@kalasetu.in` |
| Rejected artisan | `lakshmi@kalasetu.in` |
| Admin | `admin@kalasetu.in` |

All three artisan accounts can be used to try the profile review states.

## Try the main flows

1. Open **Discover**, search or filter the expanded art-form catalogue, then open a tradition.
2. Open **Shop**, filter by art form or price, and add an artwork to the cart.
3. Sign in as `learner@kalasetu.in`, then pay from the cart. The order is marked paid by the mock checkout.
4. Open **Learn**, enroll in a course, and visit **My learning** to watch lessons and mark progress.
5. Visit **Materials** or buy a recommended course and kit bundle for the 10% discount.
6. Sign in as an artisan to manage listings, courses, kits, orders and earnings. New artisan signups remain pending until an admin approves them.
7. Sign in as admin to review pending artisan applications and see all orders.
8. Discover includes 20 seeded traditions with name and state search, a schematic region map and a Load more button. Admins can edit, publish, unpublish, upload art-form images/videos, or review artisan suggestions at **Admin → Art forms**. Artisans can submit suggestions from their portal.

## Project layout

- `client/` — React pages, Tailwind styles, language labels, auth state and API helper.
- `server/src/routes/` — REST routes for auth, catalog, checkout, learning, artisans and admin.
- `server/src/lib/` — shared Prisma client and small validation helpers.
- `server/prisma/schema.prisma` — marketplace data model; SQLite is the local provider.
- `server/prisma/seed.js` — repeatable demo data and credentials.
- `server/uploads/` — locally stored Commons images for the art-form and product catalog are served from `/uploads`. Vite proxies `/uploads` to the API server during local development.

## API reference

All endpoints are prefixed with `/api`. Protected routes expect `Authorization: Bearer <token>` from the login/register response.

### Auth and discovery

- `GET /health`
- `POST /auth/register` — buyer or artisan signup; admin signup is disabled.
- `POST /auth/login`
- `GET /me`
- `GET /art-forms`, `GET /art-forms/:slug` — only published art forms are public.
- `POST /art-form-suggestions` — artisan submits a tradition for admin review.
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
- `POST /admin/artisans/:id/approve` — approve with `{ "approved": true }`; reject with `{ "approved": false, "rejectionReason": "..." }`.
- `GET /admin/orders`
- `GET /admin/art-forms`, `POST /admin/art-forms`, `PUT /admin/art-forms/:id`, `DELETE /admin/art-forms/:id`
- `GET /admin/art-form-suggestions`, `POST /admin/art-form-suggestions/:id/review`

Admin art-form uploads accept JPG/PNG/WebP images and MP4/WebM video files (up to 100 MB each). A linked art form cannot be deleted; set it to Draft to hide it from public pages. GI status is marked unverified until checked against the official registry. See [`ART_FORM_SOURCES.md`](ART_FORM_SOURCES.md) and [`IMAGE_CREDITS.md`](IMAGE_CREDITS.md) for editorial notes and local image licenses.

## Artisan profile review

New artisan signups begin with an editable profile that has not yet been submitted. Saving it records `submittedAt` and moves the profile to `PENDING`. Submitted profiles are read-only until an admin decides. A rejection includes a reason; the artisan can edit and resubmit, which clears the reason and starts review again. Product, course and kit creation is blocked until approval on both the dashboard and API.

## MVP notes

- The default artisan commission is 10%. Each paid order item stores the commission rate and seller earning snapshot.
- Bundle checkout applies the linked discount and splits the discounted amount between the course and kit seller lines.
- Mock checkout marks orders paid immediately. `server/src/routes/orders.js` keeps payment behind a small service function for a future Razorpay adapter.
- The Hindi toggle translates navigation and a few key labels; most informational content remains English.
- Seed videos use a demonstration YouTube embed URL. Art-form and sample product images are stored in `server/uploads/seed/`; their sources and licenses are listed in [`IMAGE_CREDITS.md`](IMAGE_CREDITS.md) and linked from the site footer.
- Approved artisans can upload JPG, PNG or WebP product images up to 5 MB. New files are stored in `server/uploads/products/` and saved as local `/uploads/products/...` paths.
- On Windows, stop a running API process before regenerating Prisma Client if it holds the generated query-engine DLL. If generation reports `EPERM` while replacing `query_engine-windows.dll.node`, close the app's terminals and retry `npm run db:generate`.
- The Prisma data model is written to make a future PostgreSQL provider change straightforward; update the datasource and connection string when moving databases.

## Language and demo behavior

Use the language button in the top navigation to switch between English and Hindi. The choice is saved in this browser and updates the document language; navigation, portal sidebars and selected page labels are translated. The cultural stories and course content remain in English for this MVP.

The checkout is a local mock: it creates paid demo orders immediately. No money is collected. Artisan earnings show the configured commission deduction (10% by default); payout requests in the artisan portal are records for demonstration and do not transfer funds.

### Additional artisan routes

All routes below require an approved artisan account unless noted. Upload endpoints accept multipart form data and store files under `server/uploads/`.

- `GET /artisan/profile`, `PUT /artisan/profile`, `POST /artisan/profile/photo` — view/update profile and upload a profile image.
- `GET /artisan/students`, `GET /artisan/earnings`, `POST /artisan/payouts` — learners, earnings summary and demo payout request.
- `GET /artisan/orders`, `GET /artisan/orders/:id`, `PATCH /artisan/orders/:id/fulfillment` — seller orders and shipment updates.
- `GET /artisan/art-form-suggestions`, `POST /artisan/art-form-suggestions` — manage suggestions for traditions not in the catalogue.
- `POST /artisan/courses`, `PUT /artisan/courses/:id`, `DELETE /artisan/courses/:id` — create and manage courses. Lesson, lesson-video, thumbnail, publish, reorder and kit-link routes are scoped below `/artisan/courses/:courseId`.
- `POST /artisan/kits`, `PUT /artisan/kits/:id`, `DELETE /artisan/kits/:id` — manage materials kits.
- `POST /products`, `PUT /products/:id`, `DELETE /products/:id`, `POST /products/:id/image` — product management and image upload.

For a physical product or kit checkout, send a `shippingAddress` with `name`, `phone`, `address`, `city`, `state` and `postalCode`. Course-only checkout does not require a shipping address. See `server/src/routes/` for the complete route definitions.
