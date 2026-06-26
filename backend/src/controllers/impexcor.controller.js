import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

// ---------------------------------------------------------------------------
// Washing stations
// ---------------------------------------------------------------------------
export const stationSchema = z.object({
  name: z.string().min(2),
  district: z.string().optional(),
  sector: z.string().optional(),
  altitude_m: z.number().int().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  manager: z.string().optional(),
  capacity_kg: z.number().int().optional(),
});

export const listStations = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT ws.*, COUNT(DISTINCT f.id)::int AS farmer_count, COUNT(DISTINCT b.id)::int AS batch_count
     FROM washing_stations ws
     LEFT JOIN farmers f ON f.washing_station_id = ws.id
     LEFT JOIN coffee_batches b ON b.washing_station_id = ws.id
     GROUP BY ws.id ORDER BY ws.name`,
  );
  res.json({ data: rows });
});

export const createStation = asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `INSERT INTO washing_stations (name, district, sector, altitude_m, latitude, longitude, manager, capacity_kg)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [b.name, b.district, b.sector, b.altitude_m, b.latitude, b.longitude, b.manager, b.capacity_kg],
  );
  res.status(201).json({ data: rows[0] });
});

export const updateStation = asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `UPDATE washing_stations SET
       name = COALESCE($1, name), district = COALESCE($2, district), sector = COALESCE($3, sector),
       altitude_m = COALESCE($4, altitude_m), latitude = COALESCE($5, latitude),
       longitude = COALESCE($6, longitude), manager = COALESCE($7, manager),
       capacity_kg = COALESCE($8, capacity_kg)
     WHERE id = $9 RETURNING *`,
    [b.name ?? null, b.district ?? null, b.sector ?? null, b.altitude_m ?? null, b.latitude ?? null,
      b.longitude ?? null, b.manager ?? null, b.capacity_kg ?? null, req.params.id],
  );
  if (!rows[0]) throw ApiError.notFound('Washing station not found');
  res.json({ data: rows[0] });
});

export const deleteStation = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM washing_stations WHERE id = $1', [req.params.id]);
  if (!rowCount) throw ApiError.notFound('Washing station not found');
  res.json({ message: 'Washing station deleted' });
});

// ---------------------------------------------------------------------------
// Farmers
// ---------------------------------------------------------------------------
export const farmerSchema = z.object({
  full_name: z.string().min(2),
  national_id: z.string().optional(),
  phone: z.string().optional(),
  district: z.string().optional(),
  sector: z.string().optional(),
  cell: z.string().optional(),
  washing_station_id: z.number().int().optional().nullable(),
  farm_size_ha: z.number().optional(),
  number_of_trees: z.number().int().optional(),
  certifications: z.string().optional(),
});

export const listFarmers = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const params = [];
  let where = '';
  if (search) { params.push(`%${search}%`); where = 'WHERE f.full_name ILIKE $1 OR f.district ILIKE $1'; }
  const { rows } = await query(
    `SELECT f.*, ws.name AS station_name, COUNT(b.id)::int AS batch_count
     FROM farmers f
     LEFT JOIN washing_stations ws ON ws.id = f.washing_station_id
     LEFT JOIN coffee_batches b ON b.farmer_id = f.id
     ${where}
     GROUP BY f.id, ws.name ORDER BY f.full_name`,
    params,
  );
  res.json({ data: rows });
});

export const createFarmer = asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `INSERT INTO farmers (full_name, national_id, phone, district, sector, cell, washing_station_id, farm_size_ha, number_of_trees, certifications)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [b.full_name, b.national_id, b.phone, b.district, b.sector, b.cell, b.washing_station_id, b.farm_size_ha, b.number_of_trees, b.certifications],
  );
  res.status(201).json({ data: rows[0] });
});

export const updateFarmer = asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `UPDATE farmers SET
       full_name = COALESCE($1, full_name), national_id = COALESCE($2, national_id),
       phone = COALESCE($3, phone), district = COALESCE($4, district), sector = COALESCE($5, sector),
       cell = COALESCE($6, cell), washing_station_id = COALESCE($7, washing_station_id),
       farm_size_ha = COALESCE($8, farm_size_ha), number_of_trees = COALESCE($9, number_of_trees),
       certifications = COALESCE($10, certifications)
     WHERE id = $11 RETURNING *`,
    [b.full_name ?? null, b.national_id ?? null, b.phone ?? null, b.district ?? null, b.sector ?? null,
      b.cell ?? null, b.washing_station_id ?? null, b.farm_size_ha ?? null, b.number_of_trees ?? null,
      b.certifications ?? null, req.params.id],
  );
  if (!rows[0]) throw ApiError.notFound('Farmer not found');
  res.json({ data: rows[0] });
});

export const deleteFarmer = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM farmers WHERE id = $1', [req.params.id]);
  if (!rowCount) throw ApiError.notFound('Farmer not found');
  res.json({ message: 'Farmer deleted' });
});

// ---------------------------------------------------------------------------
// Coffee batches
// ---------------------------------------------------------------------------
export const batchSchema = z.object({
  batch_code: z.string().min(2),
  farmer_id: z.number().int().optional().nullable(),
  washing_station_id: z.number().int().optional().nullable(),
  harvest_date: z.string().optional(),
  process_type: z.string().optional(),
  cherry_kg: z.number().optional(),
  green_kg: z.number().optional(),
  cupping_score: z.number().optional(),
  grade: z.string().optional(),
  status: z.enum(['received', 'processing', 'dried', 'graded', 'exported']).optional(),
  notes: z.string().optional(),
});

export const listBatches = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT b.*, f.full_name AS farmer_name, ws.name AS station_name
     FROM coffee_batches b
     LEFT JOIN farmers f ON f.id = b.farmer_id
     LEFT JOIN washing_stations ws ON ws.id = b.washing_station_id
     ORDER BY b.created_at DESC`,
  );
  res.json({ data: rows });
});

export const createBatch = asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `INSERT INTO coffee_batches (batch_code, farmer_id, washing_station_id, harvest_date, process_type, cherry_kg, green_kg, cupping_score, grade, status, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [b.batch_code, b.farmer_id, b.washing_station_id, b.harvest_date, b.process_type, b.cherry_kg, b.green_kg, b.cupping_score, b.grade, b.status ?? 'received', b.notes],
  );
  res.status(201).json({ data: rows[0] });
});

export const updateBatch = asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `UPDATE coffee_batches SET
       batch_code = COALESCE($1, batch_code), farmer_id = COALESCE($2, farmer_id),
       washing_station_id = COALESCE($3, washing_station_id), harvest_date = COALESCE($4, harvest_date),
       process_type = COALESCE($5, process_type), cherry_kg = COALESCE($6, cherry_kg),
       green_kg = COALESCE($7, green_kg), cupping_score = COALESCE($8, cupping_score),
       grade = COALESCE($9, grade), status = COALESCE($10, status), notes = COALESCE($11, notes)
     WHERE id = $12 RETURNING *`,
    [b.batch_code ?? null, b.farmer_id ?? null, b.washing_station_id ?? null, b.harvest_date ?? null,
      b.process_type ?? null, b.cherry_kg ?? null, b.green_kg ?? null, b.cupping_score ?? null,
      b.grade ?? null, b.status ?? null, b.notes ?? null, req.params.id],
  );
  if (!rows[0]) throw ApiError.notFound('Batch not found');
  res.json({ data: rows[0] });
});

export const deleteBatch = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM coffee_batches WHERE id = $1', [req.params.id]);
  if (!rowCount) throw ApiError.notFound('Batch not found');
  res.json({ message: 'Batch deleted' });
});

// ---------------------------------------------------------------------------
// Public traceability: full farmer -> station -> batch -> product chain
// ---------------------------------------------------------------------------
export const traceProduct = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT p.id, p.name, p.coffee_type, p.process_type, p.roast_level, p.grade, p.cupping_score,
            p.certification, p.origin_district,
            ws.name AS washing_station, ws.district AS station_district, ws.sector AS station_sector,
            ws.altitude_m, b.batch_code, b.harvest_date, b.process_type AS batch_process,
            b.cupping_score AS batch_cupping, b.grade AS batch_grade,
            f.full_name AS farmer_name, f.district AS farmer_district, f.certifications AS farmer_certifications
     FROM products p
     LEFT JOIN washing_stations ws ON ws.id = p.washing_station_id
     LEFT JOIN coffee_batches b ON b.id = p.batch_id
     LEFT JOIN farmers f ON f.id = b.farmer_id
     WHERE p.id = $1`,
    [req.params.productId],
  );
  if (!rows[0]) throw ApiError.notFound('Product not found');
  res.json({ data: rows[0] });
});

// Sustainability report: aggregates certifications & farmer impact.
export const sustainabilityReport = asyncHandler(async (_req, res) => {
  const farmers = await query('SELECT COUNT(*)::int AS total, COALESCE(SUM(farm_size_ha),0)::numeric AS total_ha FROM farmers');
  const certified = await query("SELECT COUNT(*)::int AS certified FROM farmers WHERE certifications IS NOT NULL AND certifications <> ''");
  const stations = await query('SELECT COUNT(*)::int AS total FROM washing_stations');
  const byProcess = await query(
    `SELECT COALESCE(process_type, 'Unknown') AS process, COUNT(*)::int AS batches,
            COALESCE(SUM(green_kg),0)::numeric AS green_kg
     FROM coffee_batches GROUP BY process_type ORDER BY batches DESC`);
  const avgCupping = await query('SELECT COALESCE(AVG(cupping_score),0)::numeric(5,2) AS avg FROM coffee_batches WHERE cupping_score IS NOT NULL');
  res.json({
    data: {
      farmers: farmers.rows[0],
      certified_farmers: certified.rows[0].certified,
      washing_stations: stations.rows[0].total,
      by_process: byProcess.rows,
      avg_cupping_score: avgCupping.rows[0].avg,
    },
  });
});
