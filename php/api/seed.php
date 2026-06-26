<?php

/**
 * Seed the MySQL database with the same demo data as the Node backend.
 *
 * Usage (from a terminal, with XAMPP MySQL running):
 *   php seed.php
 *
 * Idempotent: re-running updates existing rows instead of duplicating them.
 */

declare(strict_types=1);

$root = __DIR__;
$GLOBALS['config'] = require $root . '/config.php';
foreach (['ApiError', 'Database', 'Auth', 'Helpers'] as $cls) {
    require $root . '/src/' . $cls . '.php';
}

echo "Seeding database...\n";
Database::begin();
try {
    // Roles
    $roles = [
        ['admin', 'Administrator — full system access'],
        ['sales_manager', 'Sales Manager'],
        ['warehouse_manager', 'Warehouse Manager'],
        ['customer', 'Customer'],
    ];
    foreach ($roles as [$name, $description]) {
        Database::execute(
            'INSERT INTO roles (name, description) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE description = VALUES(description)',
            [$name, $description]
        );
    }
    $roleId = [];
    foreach (Database::query('SELECT id, name FROM roles') as $r) {
        $roleId[$r['name']] = (int) $r['id'];
    }

    // Users
    $users = [
        ['admin', 'Admin Impexcor', 'admin@impexcor.rw', 'Admin@123', '+250788000001'],
        ['sales_manager', 'Sales Manager', 'sales@impexcor.rw', 'Sales@123', '+250788000002'],
        ['warehouse_manager', 'Warehouse Manager', 'warehouse@impexcor.rw', 'Warehouse@123', '+250788000003'],
        ['customer', 'Jean Coffee Lover', 'customer@example.com', 'Customer@123', '+250788000004'],
    ];
    $userId = [];
    foreach ($users as [$role, $name, $email, $password, $phone]) {
        $hash = Auth::hashPassword($password);
        Database::execute(
            'INSERT INTO users (role_id, full_name, email, password_hash, phone, email_verified)
             VALUES (?,?,?,?,?,1)
             ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)',
            [$roleId[$role], $name, $email, $hash, $phone]
        );
        $userId[$email] = (int) Database::one('SELECT id FROM users WHERE email = ?', [$email])['id'];
    }

    // Customer profile
    Database::execute(
        "INSERT INTO customers (user_id, full_name, email, phone, address, city, country, loyalty_points)
         VALUES (?, 'Jean Coffee Lover', 'customer@example.com', '+250788000004', 'KG 11 Ave', 'Kigali', 'Rwanda', 25)
         ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)",
        [$userId['customer@example.com']]
    );
    $customerId = (int) Database::one('SELECT id FROM customers WHERE user_id = ?', [$userId['customer@example.com']])['id'];

    // Categories
    $categories = [
        ['Green Coffee Beans', 'Unroasted green coffee for export and roasters'],
        ['Roasted Coffee', 'Freshly roasted whole bean coffee'],
        ['Ground Coffee', 'Pre-ground coffee ready to brew'],
        ['Specialty Coffee', 'Micro-lot and high cupping score coffees'],
        ['Organic Coffee', 'Certified organic coffee'],
        ['Export Coffee', 'Bulk export-grade coffee lots'],
    ];
    $catId = [];
    foreach ($categories as [$name, $description]) {
        Database::execute(
            'INSERT INTO categories (name, slug, description) VALUES (?,?,?)
             ON DUPLICATE KEY UPDATE description = VALUES(description)',
            [$name, slugify($name), $description]
        );
        $catId[$name] = (int) Database::one('SELECT id FROM categories WHERE name = ?', [$name])['id'];
    }

    // Washing stations (no natural key -> only insert when empty)
    $stationId = [];
    $stations = [
        ['Nyamasheke Washing Station', 'Nyamasheke', 'Kanjongo', 1700, -2.35, 29.13, 'Eric M.', 50000],
        ['Huye Mountain Station', 'Huye', 'Maraba', 1900, -2.53, 29.74, 'Claudine U.', 40000],
        ['Rulindo Hills Station', 'Rulindo', 'Base', 1850, -1.77, 29.99, 'Patrick N.', 35000],
    ];
    foreach ($stations as $s) {
        $existing = Database::one('SELECT id FROM washing_stations WHERE name = ?', [$s[0]]);
        if ($existing) {
            $stationId[$s[0]] = (int) $existing['id'];
            continue;
        }
        $stationId[$s[0]] = Database::insert(
            'INSERT INTO washing_stations (name, district, sector, altitude_m, latitude, longitude, manager, capacity_kg)
             VALUES (?,?,?,?,?,?,?,?)',
            $s
        );
    }

    // Farmers
    $farmerId = [];
    $farmers = [
        ['Emmanuel Habimana', '1199', '+250788111001', 'Nyamasheke', 'Kanjongo', 'Gako', $stationId['Nyamasheke Washing Station'], 1.5, 800, 'Fair Trade'],
        ['Marie Mukamana', '1198', '+250788111002', 'Huye', 'Maraba', 'Cyarwa', $stationId['Huye Mountain Station'], 2.0, 1100, 'Organic, Rainforest Alliance'],
        ['Joseph Niyonsenga', '1197', '+250788111003', 'Rulindo', 'Base', 'Gitega', $stationId['Rulindo Hills Station'], 1.2, 600, ''],
    ];
    foreach ($farmers as $f) {
        $existing = Database::one('SELECT id FROM farmers WHERE full_name = ?', [$f[0]]);
        if ($existing) {
            $farmerId[$f[0]] = (int) $existing['id'];
            continue;
        }
        $farmerId[$f[0]] = Database::insert(
            'INSERT INTO farmers (full_name, national_id, phone, district, sector, cell, washing_station_id, farm_size_ha, number_of_trees, certifications)
             VALUES (?,?,?,?,?,?,?,?,?,?)',
            $f
        );
    }

    // Coffee batches
    $batchId = [];
    $batches = [
        ['IMPX-LOT-001', $farmerId['Emmanuel Habimana'], $stationId['Nyamasheke Washing Station'], '2025-03-15', 'Fully Washed', 5000, 850, 86.5, 'A1', 'graded'],
        ['IMPX-LOT-002', $farmerId['Marie Mukamana'], $stationId['Huye Mountain Station'], '2025-03-20', 'Natural', 4200, 700, 88.0, 'A1', 'graded'],
        ['IMPX-LOT-003', $farmerId['Joseph Niyonsenga'], $stationId['Rulindo Hills Station'], '2025-04-01', 'Honey', 3000, 510, 85.0, 'A2', 'processing'],
    ];
    foreach ($batches as $b) {
        Database::execute(
            'INSERT INTO coffee_batches (batch_code, farmer_id, washing_station_id, harvest_date, process_type, cherry_kg, green_kg, cupping_score, grade, status)
             VALUES (?,?,?,?,?,?,?,?,?,?)
             ON DUPLICATE KEY UPDATE status = VALUES(status)',
            $b
        );
        $batchId[$b[0]] = (int) Database::one('SELECT id FROM coffee_batches WHERE batch_code = ?', [$b[0]])['id'];
    }

    // Products + inventory
    $img = 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=600';
    $products = [
        ['Nyamasheke Fully Washed Arabica', 'Arabica', $catId['Specialty Coffee'], 'Nyamasheke', $stationId['Nyamasheke Washing Station'], $batchId['IMPX-LOT-001'], 'Fully Washed', 'Medium', 'A1', 'Bright citrus and red apple notes with a silky body.', 250, 8500, 120, 'Fair Trade', 86.5],
        ['Huye Mountain Natural', 'Arabica', $catId['Specialty Coffee'], 'Huye', $stationId['Huye Mountain Station'], $batchId['IMPX-LOT-002'], 'Natural', 'Light', 'A1', 'Juicy berry and tropical fruit with a wine-like finish.', 250, 9500, 80, 'Organic', 88.0],
        ['Rulindo Honey Process', 'Arabica', $catId['Specialty Coffee'], 'Rulindo', $stationId['Rulindo Hills Station'], $batchId['IMPX-LOT-003'], 'Honey', 'Medium', 'A2', 'Sweet caramel and stone fruit, rounded mouthfeel.', 250, 7800, 60, '', 85.0],
        ['Rwanda Export Green Beans (60kg)', 'Arabica', $catId['Green Coffee Beans'], 'Nyamasheke', $stationId['Nyamasheke Washing Station'], $batchId['IMPX-LOT-001'], 'Fully Washed', 'Green', 'A1', 'Export-grade green beans, screen 15+.', 60000, 480000, 30, 'Fair Trade', 86.0],
        ['Impexcor House Roast (Ground)', 'Arabica', $catId['Ground Coffee'], 'Huye', $stationId['Huye Mountain Station'], null, 'Fully Washed', 'Medium', 'AB', 'Everyday balanced ground coffee, chocolate and nut.', 500, 6500, 150, '', 82.0],
        ['Organic Maraba Roasted', 'Arabica', $catId['Organic Coffee'], 'Huye', $stationId['Huye Mountain Station'], $batchId['IMPX-LOT-002'], 'Natural', 'Dark', 'A1', 'Certified organic, bold and full-bodied.', 250, 10500, 40, 'Organic', 87.0],
    ];
    foreach ($products as $p) {
        $existing = Database::one('SELECT id FROM products WHERE name = ?', [$p[0]]);
        if ($existing) {
            $productId = (int) $existing['id'];
        } else {
            $productId = Database::insert(
                'INSERT INTO products
                  (name, coffee_type, category_id, origin_district, washing_station_id, batch_id, process_type,
                   roast_level, grade, description, weight_grams, unit_price, stock_quantity, certification, cupping_score, image_url)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [...$p, $img]
            );
        }
        Database::execute(
            'INSERT INTO inventory (product_id, quantity_on_hand, minimum_stock, reorder_level, warehouse_location)
             VALUES (?,?,?,?,?)
             ON DUPLICATE KEY UPDATE quantity_on_hand = VALUES(quantity_on_hand)',
            [$productId, $p[12], 20, 40, 'Kigali Main Warehouse']
        );
    }

    // Coupons
    Database::execute(
        "INSERT INTO coupons (code, discount_type, discount_value, min_order_total, is_active)
         VALUES ('WELCOME10', 'percent', 10, 5000, 1), ('SAVE5000', 'fixed', 5000, 30000, 1)
         ON DUPLICATE KEY UPDATE is_active = VALUES(is_active)"
    );

    // Sample reviews (only if none exist yet)
    if (!Database::one('SELECT id FROM reviews LIMIT 1')) {
        foreach (Database::query('SELECT id FROM products ORDER BY id LIMIT 3') as $p) {
            Database::execute(
                "INSERT INTO reviews (product_id, customer_id, rating, comment)
                 VALUES (?, ?, 5, 'Excellent coffee, great traceability!')",
                [$p['id'], $customerId]
            );
        }
    }

    Database::commit();
    echo "Seed complete.\n";
    echo "Login: admin@impexcor.rw / Admin@123\n";
} catch (Throwable $e) {
    Database::rollback();
    fwrite(STDERR, 'Seed failed: ' . $e->getMessage() . "\n");
    exit(1);
}
