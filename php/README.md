# Impexcor Coffee — XAMPP (PHP 8 + MySQL) Edition

This is the **XAMPP-native** build of the Impexcor Coffee Management & Sales
System. It runs entirely on XAMPP (Apache + MySQL + PHP) — **no Node.js,
no Composer, no PostgreSQL required**.

- **Backend:** PHP 8 (PDO/MySQL), dependency-free. JWT, bcrypt, QR codes, PDF
  invoices and Excel exports are all implemented with PHP built-ins.
- **Frontend:** the React app, pre-built into static files that Apache serves.
- **Database:** MySQL (works with XAMPP's MySQL/MariaDB).

> Prefer the original Node.js + PostgreSQL stack? That version lives on the
> `devin/initial-fullstack` branch / PR #1.

---

## What goes where

The whole `php/` folder is the deployable package. Copy its **contents** into a
folder named `impexcor` inside XAMPP's `htdocs`:

```
xampp/htdocs/impexcor/
├── index.html          ← React app entry
├── assets/             ← built JS/CSS
├── coffee.svg
├── .htaccess           ← SPA routing
└── api/                ← PHP backend
    ├── index.php       ← API front controller
    ├── .htaccess       ← API routing
    ├── config.php      ← DB / JWT settings
    ├── seed.php        ← demo-data seeder
    ├── sql/schema.sql  ← database schema
    └── src/            ← controllers + framework
```

Result:
- App: **http://localhost/impexcor/**
- API: **http://localhost/impexcor/api/**

---

## Setup (step by step)

### 1. Install & start XAMPP
Install [XAMPP](https://www.apachefriends.org/) (PHP 8+). Open the XAMPP Control
Panel and **Start** both **Apache** and **MySQL**.

### 2. Copy the files
Copy everything inside this `php/` folder into `xampp/htdocs/impexcor/`
(create the `impexcor` folder if it doesn't exist), matching the layout above.

### 3. Create the database
Open **http://localhost/phpmyadmin**, then either:

- **Via phpMyAdmin UI:** create a database named `impexcor` (collation
  `utf8mb4_general_ci`), select it, go to the **Import** tab, choose
  `api/sql/schema.sql`, and click **Go**. **OR**
- **Via SQL tab:** paste the contents of `api/sql/schema.sql` after running
  `CREATE DATABASE impexcor; USE impexcor;`.

### 4. Configure credentials (if needed)
`api/config.php` defaults to XAMPP's standard MySQL login (`root` with an empty
password) and database `impexcor`. If your MySQL uses a different user/password,
edit `api/config.php` (or set the `DB_USER` / `DB_PASSWORD` / `DB_NAME`
environment variables). **Change `JWT_SECRET` before any real deployment.**

### 5. Load the demo data
Seed the database with demo accounts and products. From a terminal:

```bash
cd xampp/htdocs/impexcor/api
# Use XAMPP's bundled PHP if `php` isn't on your PATH:
#   Windows: C:\xampp\php\php.exe seed.php
php seed.php
```

You should see `Seed complete.`

### 6. Open the app
Go to **http://localhost/impexcor/** and log in.

---

## Demo accounts

| Role              | Email                   | Password       |
|-------------------|-------------------------|----------------|
| Administrator     | admin@impexcor.rw       | `Admin@123`    |
| Sales Manager     | sales@impexcor.rw       | `Sales@123`    |
| Warehouse Manager | warehouse@impexcor.rw   | `Warehouse@123`|
| Customer          | customer@example.com    | `Customer@123` |

Demo coupon: **`WELCOME10`** (10% off orders over 5,000 RWF).

---

## Troubleshooting

- **API calls 404 / "Route not found":** make sure Apache's `mod_rewrite` is
  enabled (it is by default in XAMPP) and that `AllowOverride All` is set for
  `htdocs` (XAMPP's default). The folder **must** be named `impexcor`, because
  the built frontend and `.htaccess` files reference the `/impexcor/` base path.
- **Login fails / 500 errors:** confirm MySQL is running, the `impexcor`
  database exists with the schema imported, and `api/config.php` credentials are
  correct.
- **`Authorization` header missing:** the included `api/.htaccess` already
  forwards it; ensure you copied the `.htaccess` files (they can be hidden).
- **Deploying under a different folder name:** rebuild the frontend with a
  matching base path and update the `RewriteBase` lines in both `.htaccess`
  files (see the developer notes below).

---

## Rebuilding the frontend (developers only)

The static files in this folder were produced from `frontend/`:

```bash
cd frontend
npm install
npm run build      # outputs to frontend/dist with base path /impexcor/
```

Then copy `frontend/dist/*` over the `index.html`, `assets/`, and `coffee.svg`
here. The base path is configured via `base: '/impexcor/'` in
`frontend/vite.config.js` and `VITE_API_URL=/impexcor/api` in
`frontend/.env.production`.
