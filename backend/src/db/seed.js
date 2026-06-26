import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../config/db.js';

async function seed() {
  await withTransaction(async (client) => {
    console.log('Seeding database...');

    // Roles
    const roles = [
      ['admin', 'Administrator — full system access'],
      ['sales_manager', 'Sales Manager'],
      ['warehouse_manager', 'Warehouse Manager'],
      ['customer', 'Customer'],
    ];
    for (const [name, description] of roles) {
      await client.query(
        `INSERT INTO roles (name, description) VALUES ($1, $2)
         ON CONFLICT (name) DO NOTHING`, [name, description]);
    }
    const { rows: roleRows } = await client.query('SELECT id, name FROM roles');
    const roleId = Object.fromEntries(roleRows.map((r) => [r.name, r.id]));

    // Users
    const users = [
      ['admin', 'Admin Impexcor', 'admin@impexcor.rw', 'Admin@123', '+250788000001'],
      ['sales_manager', 'Sales Manager', 'sales@impexcor.rw', 'Sales@123', '+250788000002'],
      ['warehouse_manager', 'Warehouse Manager', 'warehouse@impexcor.rw', 'Warehouse@123', '+250788000003'],
      ['customer', 'Jean Coffee Lover', 'customer@example.com', 'Customer@123', '+250788000004'],
    ];
    const userId = {};
    for (const [role, name, email, password, phone] of users) {
      const hash = await bcrypt.hash(password, 10);
      const { rows } = await client.query(
        `INSERT INTO users (role_id, full_name, email, password_hash, phone, email_verified)
         VALUES ($1,$2,$3,$4,$5,TRUE)
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [roleId[role], name, email, hash, phone]);
      userId[email] = rows[0].id;
    }
    // Customer profile
    const { rows: custRows } = await client.query(
      `INSERT INTO customers (user_id, full_name, email, phone, address, city, country, loyalty_points)
       VALUES ($1, 'Jean Coffee Lover', 'customer@example.com', '+250788000004', 'KG 11 Ave', 'Kigali', 'Rwanda', 25)
       ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      [userId['customer@example.com']]);
    const customerId = custRows[0].id;

    // Categories
    const categories = [
      ['Green Coffee Beans', 'Unroasted green coffee for export and roasters'],
      ['Roasted Coffee', 'Freshly roasted whole bean coffee'],
      ['Ground Coffee', 'Pre-ground coffee ready to brew'],
      ['Specialty Coffee', 'Micro-lot and high cupping score coffees'],
      ['Organic Coffee', 'Certified organic coffee'],
      ['Export Coffee', 'Bulk export-grade coffee lots'],
    ];
    const catId = {};
    for (const [name, description] of categories) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const { rows } = await client.query(
        `INSERT INTO categories (name, slug, description) VALUES ($1,$2,$3)
         ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description RETURNING id`,
        [name, slug, description]);
      catId[name] = rows[0].id;
    }

    // Washing stations
    const stations = [
      ['Nyamasheke Washing Station', 'Nyamasheke', 'Kanjongo', 1700, -2.35, 29.13, 'Eric M.', 50000],
      ['Huye Mountain Station', 'Huye', 'Maraba', 1900, -2.53, 29.74, 'Claudine U.', 40000],
      ['Rulindo Hills Station', 'Rulindo', 'Base', 1850, -1.77, 29.99, 'Patrick N.', 35000],
    ];
    const stationId = {};
    for (const s of stations) {
      const { rows } = await client.query(
        `INSERT INTO washing_stations (name, district, sector, altitude_m, latitude, longitude, manager, capacity_kg)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, s);
      stationId[s[0]] = rows[0].id;
    }

    // Farmers
    const farmers = [
      ['Emmanuel Habimana', '1199', '+250788111001', 'Nyamasheke', 'Kanjongo', 'Gako', stationId['Nyamasheke Washing Station'], 1.5, 800, 'Fair Trade'],
      ['Marie Mukamana', '1198', '+250788111002', 'Huye', 'Maraba', 'Cyarwa', stationId['Huye Mountain Station'], 2.0, 1100, 'Organic, Rainforest Alliance'],
      ['Joseph Niyonsenga', '1197', '+250788111003', 'Rulindo', 'Base', 'Gitega', stationId['Rulindo Hills Station'], 1.2, 600, ''],
    ];
    const farmerId = {};
    for (const f of farmers) {
      const { rows } = await client.query(
        `INSERT INTO farmers (full_name, national_id, phone, district, sector, cell, washing_station_id, farm_size_ha, number_of_trees, certifications)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, f);
      farmerId[f[0]] = rows[0].id;
    }

    // Coffee batches
    const batches = [
      ['IMPX-LOT-001', farmerId['Emmanuel Habimana'], stationId['Nyamasheke Washing Station'], '2025-03-15', 'Fully Washed', 5000, 850, 86.5, 'A1', 'graded'],
      ['IMPX-LOT-002', farmerId['Marie Mukamana'], stationId['Huye Mountain Station'], '2025-03-20', 'Natural', 4200, 700, 88.0, 'A1', 'graded'],
      ['IMPX-LOT-003', farmerId['Joseph Niyonsenga'], stationId['Rulindo Hills Station'], '2025-04-01', 'Honey', 3000, 510, 85.0, 'A2', 'processing'],
    ];
    const batchId = {};
    for (const b of batches) {
      const { rows } = await client.query(
        `INSERT INTO coffee_batches (batch_code, farmer_id, washing_station_id, harvest_date, process_type, cherry_kg, green_kg, cupping_score, grade, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, b);
      batchId[b[0]] = rows[0].id;
    }

    // Products
    const products = [
      ['Nyamasheke Fully Washed Arabica', 'Arabica', catId['Specialty Coffee'], 'Nyamasheke', stationId['Nyamasheke Washing Station'], batchId['IMPX-LOT-001'], 'Fully Washed', 'Medium', 'A1', 'Bright citrus and red apple notes with a silky body.', 250, 8500, 120, 'Fair Trade', 86.5],
      ['Huye Mountain Natural', 'Arabica', catId['Specialty Coffee'], 'Huye', stationId['Huye Mountain Station'], batchId['IMPX-LOT-002'], 'Natural', 'Light', 'A1', 'Juicy berry and tropical fruit with a wine-like finish.', 250, 9500, 80, 'Organic', 88.0],
      ['Rulindo Honey Process', 'Arabica', catId['Specialty Coffee'], 'Rulindo', stationId['Rulindo Hills Station'], batchId['IMPX-LOT-003'], 'Honey', 'Medium', 'A2', 'Sweet caramel and stone fruit, rounded mouthfeel.', 250, 7800, 60, '', 85.0],
      ['Rwanda Export Green Beans (60kg)', 'Arabica', catId['Green Coffee Beans'], 'Nyamasheke', stationId['Nyamasheke Washing Station'], batchId['IMPX-LOT-001'], 'Fully Washed', 'Green', 'A1', 'Export-grade green beans, screen 15+.', 60000, 480000, 30, 'Fair Trade', 86.0],
      ['Impexcor House Roast (Ground)', 'Arabica', catId['Ground Coffee'], 'Huye', stationId['Huye Mountain Station'], null, 'Fully Washed', 'Medium', 'AB', 'Everyday balanced ground coffee, chocolate and nut.', 500, 6500, 150, '', 82.0],
      ['Organic Maraba Roasted', 'Arabica', catId['Organic Coffee'], 'Huye', stationId['Huye Mountain Station'], batchId['IMPX-LOT-002'], 'Natural', 'Dark', 'A1', 'Certified organic, bold and full-bodied.', 250, 10500, 40, 'Organic', 87.0],
    ];
    for (const p of products) {
      const { rows } = await client.query(
        `INSERT INTO products
          (name, coffee_type, category_id, origin_district, washing_station_id, batch_id, process_type,
           roast_level, grade, description, weight_grams, unit_price, stock_quantity, certification, cupping_score, image_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
        [...p, `https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=600`]);
      await client.query(
        `INSERT INTO inventory (product_id, quantity_on_hand, minimum_stock, reorder_level, warehouse_location)
         VALUES ($1,$2,$3,$4,$5) ON CONFLICT (product_id) DO NOTHING`,
        [rows[0].id, p[12], 20, 40, 'Kigali Main Warehouse']);
    }

    // Coupons
    await client.query(
      `INSERT INTO coupons (code, discount_type, discount_value, min_order_total, is_active)
       VALUES ('WELCOME10', 'percent', 10, 5000, TRUE), ('SAVE5000', 'fixed', 5000, 30000, TRUE)
       ON CONFLICT (code) DO NOTHING`);

    // Sample reviews
    const { rows: prodList } = await client.query('SELECT id FROM products ORDER BY id LIMIT 3');
    for (const p of prodList) {
      await client.query(
        `INSERT INTO reviews (product_id, customer_id, rating, comment)
         VALUES ($1, $2, 5, 'Excellent coffee, great traceability!')`,
        [p.id, customerId]);
    }

    console.log('Seed complete.');
    console.log('Login: admin@impexcor.rw / Admin@123');
  });
}

seed()
  .then(() => pool.end())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    pool.end().finally(() => process.exit(1));
  });
