-- Impexcor Coffee — MySQL schema (XAMPP / MariaDB / MySQL 8)
-- Normalized schema with PKs, FKs, indexes and relationships.
-- Ported from the original PostgreSQL schema (same tables, columns and relations).

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- Roles & Users
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(50) NOT NULL UNIQUE,           -- admin, sales_manager, warehouse_manager, customer
    description TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    role_id             INT NOT NULL,
    full_name           VARCHAR(150) NOT NULL,
    email               VARCHAR(150) NOT NULL UNIQUE,
    password_hash       VARCHAR(255) NOT NULL,
    phone               VARCHAR(40),
    is_active           TINYINT(1) NOT NULL DEFAULT 1,
    email_verified      TINYINT(1) NOT NULL DEFAULT 0,
    verification_token  VARCHAR(255),
    reset_token         VARCHAR(255),
    reset_token_expires DATETIME,
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
    INDEX idx_users_role (role_id),
    INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Customers (extends a user account)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    user_id        INT UNIQUE,
    full_name      VARCHAR(150) NOT NULL,
    email          VARCHAR(150) NOT NULL,
    phone          VARCHAR(40),
    address        TEXT,
    city           VARCHAR(100),
    country        VARCHAR(100) DEFAULT 'Rwanda',
    loyalty_points INT NOT NULL DEFAULT 0,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_customers_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(120) NOT NULL UNIQUE,
    slug        VARCHAR(120) NOT NULL UNIQUE,
    description TEXT,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Farmers & Washing stations (Impexcor specific)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS washing_stations (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    district    VARCHAR(100),
    sector      VARCHAR(100),
    altitude_m  INT,
    latitude    DECIMAL(9,6),
    longitude   DECIMAL(9,6),
    manager     VARCHAR(150),
    capacity_kg INT,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS farmers (
    id                 INT AUTO_INCREMENT PRIMARY KEY,
    full_name          VARCHAR(150) NOT NULL,
    national_id        VARCHAR(40),
    phone              VARCHAR(40),
    district           VARCHAR(100),
    sector             VARCHAR(100),
    cell               VARCHAR(100),
    washing_station_id INT,
    farm_size_ha       DECIMAL(8,2),
    number_of_trees    INT,
    certifications     TEXT,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_farmers_station FOREIGN KEY (washing_station_id) REFERENCES washing_stations(id) ON DELETE SET NULL,
    INDEX idx_farmers_station (washing_station_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Coffee batches (farmer -> station -> processing -> lot)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coffee_batches (
    id                 INT AUTO_INCREMENT PRIMARY KEY,
    batch_code         VARCHAR(60) NOT NULL UNIQUE,
    farmer_id          INT,
    washing_station_id INT,
    harvest_date       DATE,
    process_type       VARCHAR(60),    -- Fully Washed, Natural, Honey, Anaerobic
    cherry_kg          DECIMAL(10,2),
    green_kg           DECIMAL(10,2),
    cupping_score      DECIMAL(5,2),   -- SCA score
    grade              VARCHAR(30),
    status             VARCHAR(40) NOT NULL DEFAULT 'received', -- received, processing, dried, graded, exported
    notes              TEXT,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_batches_farmer FOREIGN KEY (farmer_id) REFERENCES farmers(id) ON DELETE SET NULL,
    CONSTRAINT fk_batches_station FOREIGN KEY (washing_station_id) REFERENCES washing_stations(id) ON DELETE SET NULL,
    INDEX idx_batches_farmer (farmer_id),
    INDEX idx_batches_station (washing_station_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id                 INT AUTO_INCREMENT PRIMARY KEY,
    name               VARCHAR(180) NOT NULL,
    coffee_type        VARCHAR(80),       -- Arabica, Robusta
    category_id        INT,
    origin_district    VARCHAR(100),
    washing_station_id INT,
    batch_id           INT,
    process_type       VARCHAR(60),
    roast_level        VARCHAR(40),       -- Green, Light, Medium, Dark
    grade              VARCHAR(30),
    description        TEXT,
    weight_grams       INT,
    unit_price         DECIMAL(12,2) NOT NULL DEFAULT 0,
    stock_quantity     INT NOT NULL DEFAULT 0,
    image_url          TEXT,
    is_available       TINYINT(1) NOT NULL DEFAULT 1,
    certification      VARCHAR(120),
    cupping_score      DECIMAL(5,2),
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_station FOREIGN KEY (washing_station_id) REFERENCES washing_stations(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_batch FOREIGN KEY (batch_id) REFERENCES coffee_batches(id) ON DELETE SET NULL,
    INDEX idx_products_category (category_id),
    INDEX idx_products_station (washing_station_id),
    INDEX idx_products_name (name),
    INDEX idx_products_available (is_available)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Inventory & stock movements
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory (
    id                 INT AUTO_INCREMENT PRIMARY KEY,
    product_id         INT NOT NULL UNIQUE,
    quantity_on_hand   INT NOT NULL DEFAULT 0,
    minimum_stock      INT NOT NULL DEFAULT 10,
    reorder_level      INT NOT NULL DEFAULT 20,
    warehouse_location VARCHAR(120),
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_inventory_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS stock_movements (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    product_id    INT NOT NULL,
    movement_type VARCHAR(20) NOT NULL,   -- incoming, outgoing, adjustment
    quantity      INT NOT NULL,
    reference     VARCHAR(120),
    note          TEXT,
    created_by    INT,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_movements_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_movements_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_movements_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Coupons
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coupons (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    code            VARCHAR(50) NOT NULL UNIQUE,
    discount_type   VARCHAR(20) NOT NULL DEFAULT 'percent', -- percent, fixed
    discount_value  DECIMAL(12,2) NOT NULL,
    min_order_total DECIMAL(12,2) DEFAULT 0,
    expires_at      DATETIME,
    usage_limit     INT,
    used_count      INT NOT NULL DEFAULT 0,
    is_active       TINYINT(1) NOT NULL DEFAULT 1,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Orders & order items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    order_number     VARCHAR(40) NOT NULL UNIQUE,
    customer_id      INT,
    coupon_id        INT,
    subtotal         DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount         DECIMAL(12,2) NOT NULL DEFAULT 0,
    total            DECIMAL(12,2) NOT NULL DEFAULT 0,
    shipping_address TEXT,
    payment_method   VARCHAR(40),     -- credit_card, visa, mastercard, mobile_money, bank_transfer, paypal
    payment_status   VARCHAR(30) NOT NULL DEFAULT 'unpaid', -- unpaid, paid, refunded
    order_status     VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending, approved, processing, packed, shipped, delivered, cancelled
    tracking_number  VARCHAR(80),
    notes            TEXT,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    CONSTRAINT fk_orders_coupon FOREIGN KEY (coupon_id) REFERENCES coupons(id) ON DELETE SET NULL,
    INDEX idx_orders_customer (customer_id),
    INDEX idx_orders_status (order_status),
    INDEX idx_orders_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS order_items (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    order_id     INT NOT NULL,
    product_id   INT,
    product_name VARCHAR(180) NOT NULL,
    quantity     INT NOT NULL,
    unit_price   DECIMAL(12,2) NOT NULL,
    line_total   DECIMAL(12,2) NOT NULL,
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    INDEX idx_order_items_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Payments & shipments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    order_id        INT NOT NULL,
    amount          DECIMAL(12,2) NOT NULL,
    method          VARCHAR(40),
    status          VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending, completed, failed, refunded
    transaction_ref VARCHAR(120),
    paid_at         DATETIME,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    INDEX idx_payments_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS shipments (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    order_id        INT NOT NULL,
    carrier         VARCHAR(120),
    tracking_number VARCHAR(80),
    status          VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending, in_transit, delivered
    shipped_at      DATETIME,
    delivered_at    DATETIME,
    destination     TEXT,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_shipments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    INDEX idx_shipments_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Reviews & wishlist
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    product_id  INT NOT NULL,
    customer_id INT,
    rating      INT NOT NULL,
    comment     TEXT,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reviews_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    INDEX idx_reviews_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS wishlist (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    product_id  INT NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_wishlist_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    CONSTRAINT fk_wishlist_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE KEY uq_wishlist (customer_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Notifications & audit logs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT,
    type       VARCHAR(50) NOT NULL,    -- new_order, low_inventory, payment, shipment, registration
    title      VARCHAR(180) NOT NULL,
    message    TEXT,
    is_read    TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notifications_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS audit_logs (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT,
    action     VARCHAR(120) NOT NULL,
    entity     VARCHAR(80),
    entity_id  VARCHAR(80),
    metadata   JSON,
    ip_address VARCHAR(60),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_audit_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;
