# Impexcor Coffee — Management & Sales System

A full-stack Coffee Management and Sales platform for **Impexcor Coffee**, a Rwandan
specialty coffee producer, processor, and exporter. It combines an e-commerce
storefront with an internal ERP covering products, inventory, orders, customers,
reporting, and Impexcor-specific modules for **farmers, washing stations, coffee
batch traceability, and quality grading**.

## Tech Stack

| Layer        | Technology                                   |
| ------------ | -------------------------------------------- |
| Frontend     | React 18 + Vite + Tailwind CSS + Recharts    |
| Backend      | Node.js + Express.js                         |
| Database     | PostgreSQL                                    |
| Auth         | JWT (access tokens) + bcrypt password hashing |
| API          | RESTful JSON                                  |
| Container    | Docker + docker-compose                       |

## Features

### Roles
- **Administrator** — full control: users, products, categories, orders, inventory,
  customers, reports, dashboards.
- **Sales Manager** — products (read), customer orders, order status, customers, sales reports.
- **Warehouse Manager** — inventory, stock movements (incoming/outgoing), low-stock alerts.
- **Customer** — register/login, browse & search products, cart, checkout, order
  history & tracking, profile, reviews.

### Core modules
- Authentication & role-based authorization (JWT + bcrypt), rate limiting, input validation, audit logs
- Products & categories with rich specialty-coffee attributes, search & filtering
- Shopping cart, wishlist, coupons, checkout, orders & order items
- Order lifecycle: Pending → Approved → Processing → Packed → Shipped → Delivered / Cancelled
- Inventory with stock movements, minimum stock levels & reorder alerts
- Customers with purchase history & loyalty points
- Payments & shipments
- Reviews & ratings
- Notifications
- Reports & dashboards (revenue, sales over time, best sellers, orders by status, inventory)

### Impexcor-specific modules
- **Farmer management** — register & manage coffee suppliers
- **Washing station management** — multiple stations across Rwanda
- **Coffee batch tracking** — farmer → washing station → processing → lot → export
- **Quality grading & cupping scores**
- **Traceability** — public lookup of a coffee lot's origin, station & process

## Repository layout

```
impexcor-coffee/
├── backend/            # Express API + PostgreSQL
│   └── src/
│       ├── config/     # db pool, env
│       ├── db/         # schema.sql, migrate, seed
│       ├── middleware/ # auth, validation, rate limit, errors
│       ├── controllers/
│       ├── routes/
│       └── utils/
├── frontend/           # React + Vite + Tailwind
├── docker-compose.yml
└── README.md
```

## Getting started

### Option A — Docker (recommended)

```bash
cp backend/.env.example backend/.env
docker compose up --build
```

- API:      http://localhost:4000/api
- Frontend: http://localhost:5173
- Postgres: localhost:5432

The backend container runs migrations + seed automatically on first boot.

### Option B — local dev

Prerequisites: Node 18+, PostgreSQL 14+.

```bash
# 1. Database
createdb impexcor

# 2. Backend
cd backend
cp .env.example .env        # edit DATABASE_URL if needed
npm install
npm run db:migrate
npm run db:seed
npm run dev                 # http://localhost:4000

# 3. Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

## Seed accounts

| Role              | Email                       | Password      |
| ----------------- | --------------------------- | ------------- |
| Administrator     | admin@impexcor.rw           | Admin@123     |
| Sales Manager     | sales@impexcor.rw           | Sales@123     |
| Warehouse Manager | warehouse@impexcor.rw       | Warehouse@123 |
| Customer          | customer@example.com        | Customer@123  |

## API documentation

See [`backend/API.md`](backend/API.md) for the full REST endpoint reference.

## Scripts

Backend (`cd backend`):
- `npm run dev` — start API with nodemon
- `npm start` — start API
- `npm run db:migrate` — apply schema
- `npm run db:seed` — seed demo data
- `npm run lint` — ESLint

Frontend (`cd frontend`):
- `npm run dev` — Vite dev server
- `npm run build` — production build
- `npm run lint` — ESLint
