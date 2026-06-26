-- Impexcor Coffee — PostgreSQL schema
-- Normalized schema with PKs, FKs, indexes and relationships.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Roles & Users
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(50) UNIQUE NOT NULL,           -- admin, sales_manager, warehouse_manager, customer
    description TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id                 SERIAL PRIMARY KEY,
    role_id            INTEGER NOT NULL REFERENCES roles(id),
    full_name          VARCHAR(150) NOT NULL,
    email              VARCHAR(150) UNIQUE NOT NULL,
    password_hash      VARCHAR(255) NOT NULL,
    phone              VARCHAR(40),
    is_active          BOOLEAN NOT NULL DEFAULT TRUE,
    email_verified     BOOLEAN NOT NULL DEFAULT FALSE,
    verification_token VARCHAR(255),
    reset_token        VARCHAR(255),
    reset_token_expires TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ---------------------------------------------------------------------------
-- Customers (extends a user account)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
    id             SERIAL PRIMARY KEY,
    user_id        INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    full_name      VARCHAR(150) NOT NULL,
    email          VARCHAR(150) NOT NULL,
    phone          VARCHAR(40),
    address        TEXT,
    city           VARCHAR(100),
    country        VARCHAR(100) DEFAULT 'Rwanda',
    loyalty_points INTEGER NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customers_user ON customers(user_id);

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(120) UNIQUE NOT NULL,
    slug        VARCHAR(120) UNIQUE NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Farmers & Washing stations (Impexcor specific)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS washing_stations (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    district    VARCHAR(100),
    sector      VARCHAR(100),
    altitude_m  INTEGER,
    latitude    NUMERIC(9,6),
    longitude   NUMERIC(9,6),
    manager     VARCHAR(150),
    capacity_kg INTEGER,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS farmers (
    id                SERIAL PRIMARY KEY,
    full_name         VARCHAR(150) NOT NULL,
    national_id       VARCHAR(40),
    phone             VARCHAR(40),
    district          VARCHAR(100),
    sector            VARCHAR(100),
    cell              VARCHAR(100),
    washing_station_id INTEGER REFERENCES washing_stations(id) ON DELETE SET NULL,
    farm_size_ha      NUMERIC(8,2),
    number_of_trees   INTEGER,
    certifications    TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_farmers_station ON farmers(washing_station_id);

-- ---------------------------------------------------------------------------
-- Coffee batches (farmer -> station -> processing -> lot)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coffee_batches (
    id                 SERIAL PRIMARY KEY,
    batch_code         VARCHAR(60) UNIQUE NOT NULL,
    farmer_id          INTEGER REFERENCES farmers(id) ON DELETE SET NULL,
    washing_station_id INTEGER REFERENCES washing_stations(id) ON DELETE SET NULL,
    harvest_date       DATE,
    process_type       VARCHAR(60),    -- Fully Washed, Natural, Honey, Anaerobic
    cherry_kg          NUMERIC(10,2),
    green_kg           NUMERIC(10,2),
    cupping_score      NUMERIC(5,2),   -- SCA score
    grade              VARCHAR(30),
    status             VARCHAR(40) NOT NULL DEFAULT 'received', -- received, processing, dried, graded, exported
    notes             TEXT,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_batches_farmer ON coffee_batches(farmer_id);
CREATE INDEX IF NOT EXISTS idx_batches_station ON coffee_batches(washing_station_id);

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id                 SERIAL PRIMARY KEY,
    name               VARCHAR(180) NOT NULL,
    coffee_type        VARCHAR(80),       -- Arabica, Robusta
    category_id        INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    origin_district    VARCHAR(100),
    washing_station_id INTEGER REFERENCES washing_stations(id) ON DELETE SET NULL,
    batch_id           INTEGER REFERENCES coffee_batches(id) ON DELETE SET NULL,
    process_type       VARCHAR(60),
    roast_level        VARCHAR(40),       -- Green, Light, Medium, Dark
    grade              VARCHAR(30),
    description        TEXT,
    weight_grams       INTEGER,
    unit_price         NUMERIC(12,2) NOT NULL DEFAULT 0,
    stock_quantity     INTEGER NOT NULL DEFAULT 0,
    image_url          TEXT,
    is_available       BOOLEAN NOT NULL DEFAULT TRUE,
    certification      VARCHAR(120),
    cupping_score      NUMERIC(5,2),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_station ON products(washing_station_id);
CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
CREATE INDEX IF NOT EXISTS idx_products_available ON products(is_available);

-- ---------------------------------------------------------------------------
-- Inventory & stock movements
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory (
    id                 SERIAL PRIMARY KEY,
    product_id         INTEGER UNIQUE NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity_on_hand   INTEGER NOT NULL DEFAULT 0,
    minimum_stock      INTEGER NOT NULL DEFAULT 10,
    reorder_level      INTEGER NOT NULL DEFAULT 20,
    warehouse_location VARCHAR(120),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_movements (
    id            SERIAL PRIMARY KEY,
    product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    movement_type VARCHAR(20) NOT NULL,   -- incoming, outgoing, adjustment
    quantity      INTEGER NOT NULL,
    reference     VARCHAR(120),
    note          TEXT,
    created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_movements_product ON stock_movements(product_id);

-- ---------------------------------------------------------------------------
-- Coupons
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coupons (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(50) UNIQUE NOT NULL,
    discount_type   VARCHAR(20) NOT NULL DEFAULT 'percent', -- percent, fixed
    discount_value  NUMERIC(12,2) NOT NULL,
    min_order_total NUMERIC(12,2) DEFAULT 0,
    expires_at      TIMESTAMPTZ,
    usage_limit     INTEGER,
    used_count      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Orders & order items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
    id               SERIAL PRIMARY KEY,
    order_number     VARCHAR(40) UNIQUE NOT NULL,
    customer_id      INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    coupon_id        INTEGER REFERENCES coupons(id) ON DELETE SET NULL,
    subtotal         NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount         NUMERIC(12,2) NOT NULL DEFAULT 0,
    total            NUMERIC(12,2) NOT NULL DEFAULT 0,
    shipping_address TEXT,
    payment_method   VARCHAR(40),     -- credit_card, visa, mastercard, mobile_money, bank_transfer, paypal
    payment_status   VARCHAR(30) NOT NULL DEFAULT 'unpaid', -- unpaid, paid, refunded
    order_status     VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending, approved, processing, packed, shipped, delivered, cancelled
    tracking_number  VARCHAR(80),
    notes            TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

CREATE TABLE IF NOT EXISTS order_items (
    id          SERIAL PRIMARY KEY,
    order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id  INTEGER REFERENCES products(id) ON DELETE SET NULL,
    product_name VARCHAR(180) NOT NULL,
    quantity    INTEGER NOT NULL,
    unit_price  NUMERIC(12,2) NOT NULL,
    line_total  NUMERIC(12,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- ---------------------------------------------------------------------------
-- Payments & shipments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
    id            SERIAL PRIMARY KEY,
    order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    amount        NUMERIC(12,2) NOT NULL,
    method        VARCHAR(40),
    status        VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending, completed, failed, refunded
    transaction_ref VARCHAR(120),
    paid_at       TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);

CREATE TABLE IF NOT EXISTS shipments (
    id              SERIAL PRIMARY KEY,
    order_id        INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    carrier         VARCHAR(120),
    tracking_number VARCHAR(80),
    status          VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending, in_transit, delivered
    shipped_at      TIMESTAMPTZ,
    delivered_at    TIMESTAMPTZ,
    destination     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shipments_order ON shipments(order_id);

-- ---------------------------------------------------------------------------
-- Reviews & wishlist
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
    id          SERIAL PRIMARY KEY,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);

CREATE TABLE IF NOT EXISTS wishlist (
    id          SERIAL PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (customer_id, product_id)
);

-- ---------------------------------------------------------------------------
-- Notifications & audit logs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
    type       VARCHAR(50) NOT NULL,    -- new_order, low_inventory, payment, shipment, registration
    title      VARCHAR(180) NOT NULL,
    message    TEXT,
    is_read    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

CREATE TABLE IF NOT EXISTS audit_logs (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action     VARCHAR(120) NOT NULL,
    entity     VARCHAR(80),
    entity_id  VARCHAR(80),
    metadata   JSONB,
    ip_address VARCHAR(60),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
