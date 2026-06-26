<?php

class ImpexcorController
{
    // ---- Washing stations ----
    public static array $stationSchema = [
        'name'        => ['type' => 'string', 'min' => 2],
        'district'    => ['type' => 'string', 'optional' => true],
        'sector'      => ['type' => 'string', 'optional' => true],
        'altitude_m'  => ['type' => 'int', 'optional' => true],
        'latitude'    => ['type' => 'number', 'optional' => true],
        'longitude'   => ['type' => 'number', 'optional' => true],
        'manager'     => ['type' => 'string', 'optional' => true],
        'capacity_kg' => ['type' => 'int', 'optional' => true],
    ];

    public static function listStations(Request $req): void
    {
        $rows = Database::query(
            'SELECT ws.*, COUNT(DISTINCT f.id) AS farmer_count, COUNT(DISTINCT b.id) AS batch_count
             FROM washing_stations ws
             LEFT JOIN farmers f ON f.washing_station_id = ws.id
             LEFT JOIN coffee_batches b ON b.washing_station_id = ws.id
             GROUP BY ws.id ORDER BY ws.name'
        );
        Response::json(['data' => $rows]);
    }

    public static function createStation(Request $req): void
    {
        $b = $req->body;
        $id = Database::insert(
            'INSERT INTO washing_stations (name, district, sector, altitude_m, latitude, longitude, manager, capacity_kg)
             VALUES (?,?,?,?,?,?,?,?)',
            [$b['name'], $b['district'] ?? null, $b['sector'] ?? null, $b['altitude_m'] ?? null, $b['latitude'] ?? null,
                $b['longitude'] ?? null, $b['manager'] ?? null, $b['capacity_kg'] ?? null]
        );
        $row = Database::one('SELECT * FROM washing_stations WHERE id = ?', [$id]);
        Response::json(['data' => $row], 201);
    }

    public static function updateStation(Request $req): void
    {
        $b = $req->body;
        Database::execute(
            'UPDATE washing_stations SET
               name = COALESCE(?, name), district = COALESCE(?, district), sector = COALESCE(?, sector),
               altitude_m = COALESCE(?, altitude_m), latitude = COALESCE(?, latitude),
               longitude = COALESCE(?, longitude), manager = COALESCE(?, manager),
               capacity_kg = COALESCE(?, capacity_kg)
             WHERE id = ?',
            [$b['name'] ?? null, $b['district'] ?? null, $b['sector'] ?? null, $b['altitude_m'] ?? null, $b['latitude'] ?? null,
                $b['longitude'] ?? null, $b['manager'] ?? null, $b['capacity_kg'] ?? null, $req->params['id']]
        );
        $row = Database::one('SELECT * FROM washing_stations WHERE id = ?', [$req->params['id']]);
        if (!$row) {
            throw ApiError::notFound('Washing station not found');
        }
        Response::json(['data' => $row]);
    }

    public static function deleteStation(Request $req): void
    {
        $count = Database::execute('DELETE FROM washing_stations WHERE id = ?', [$req->params['id']]);
        if (!$count) {
            throw ApiError::notFound('Washing station not found');
        }
        Response::json(['message' => 'Washing station deleted']);
    }

    // ---- Farmers ----
    public static array $farmerSchema = [
        'full_name'          => ['type' => 'string', 'min' => 2],
        'national_id'        => ['type' => 'string', 'optional' => true],
        'phone'              => ['type' => 'string', 'optional' => true],
        'district'           => ['type' => 'string', 'optional' => true],
        'sector'             => ['type' => 'string', 'optional' => true],
        'cell'               => ['type' => 'string', 'optional' => true],
        'washing_station_id' => ['type' => 'int', 'optional' => true, 'nullable' => true],
        'farm_size_ha'       => ['type' => 'number', 'optional' => true],
        'number_of_trees'    => ['type' => 'int', 'optional' => true],
        'certifications'     => ['type' => 'string', 'optional' => true],
    ];

    public static function listFarmers(Request $req): void
    {
        $params = [];
        $where = '';
        if (!empty($req->query['search'])) {
            $params[] = '%' . $req->query['search'] . '%';
            $params[] = '%' . $req->query['search'] . '%';
            $where = 'WHERE f.full_name LIKE ? OR f.district LIKE ?';
        }
        $rows = Database::query(
            "SELECT f.*, ws.name AS station_name, COUNT(b.id) AS batch_count
             FROM farmers f
             LEFT JOIN washing_stations ws ON ws.id = f.washing_station_id
             LEFT JOIN coffee_batches b ON b.farmer_id = f.id
             $where
             GROUP BY f.id, ws.name ORDER BY f.full_name",
            $params
        );
        Response::json(['data' => $rows]);
    }

    public static function createFarmer(Request $req): void
    {
        $b = $req->body;
        $id = Database::insert(
            'INSERT INTO farmers (full_name, national_id, phone, district, sector, cell, washing_station_id, farm_size_ha, number_of_trees, certifications)
             VALUES (?,?,?,?,?,?,?,?,?,?)',
            [$b['full_name'], $b['national_id'] ?? null, $b['phone'] ?? null, $b['district'] ?? null, $b['sector'] ?? null,
                $b['cell'] ?? null, $b['washing_station_id'] ?? null, $b['farm_size_ha'] ?? null, $b['number_of_trees'] ?? null, $b['certifications'] ?? null]
        );
        $row = Database::one('SELECT * FROM farmers WHERE id = ?', [$id]);
        Response::json(['data' => $row], 201);
    }

    public static function updateFarmer(Request $req): void
    {
        $b = $req->body;
        Database::execute(
            'UPDATE farmers SET
               full_name = COALESCE(?, full_name), national_id = COALESCE(?, national_id),
               phone = COALESCE(?, phone), district = COALESCE(?, district), sector = COALESCE(?, sector),
               cell = COALESCE(?, cell), washing_station_id = COALESCE(?, washing_station_id),
               farm_size_ha = COALESCE(?, farm_size_ha), number_of_trees = COALESCE(?, number_of_trees),
               certifications = COALESCE(?, certifications)
             WHERE id = ?',
            [$b['full_name'] ?? null, $b['national_id'] ?? null, $b['phone'] ?? null, $b['district'] ?? null, $b['sector'] ?? null,
                $b['cell'] ?? null, $b['washing_station_id'] ?? null, $b['farm_size_ha'] ?? null, $b['number_of_trees'] ?? null,
                $b['certifications'] ?? null, $req->params['id']]
        );
        $row = Database::one('SELECT * FROM farmers WHERE id = ?', [$req->params['id']]);
        if (!$row) {
            throw ApiError::notFound('Farmer not found');
        }
        Response::json(['data' => $row]);
    }

    public static function deleteFarmer(Request $req): void
    {
        $count = Database::execute('DELETE FROM farmers WHERE id = ?', [$req->params['id']]);
        if (!$count) {
            throw ApiError::notFound('Farmer not found');
        }
        Response::json(['message' => 'Farmer deleted']);
    }

    // ---- Coffee batches ----
    public static array $batchSchema = [
        'batch_code'         => ['type' => 'string', 'min' => 2],
        'farmer_id'          => ['type' => 'int', 'optional' => true, 'nullable' => true],
        'washing_station_id' => ['type' => 'int', 'optional' => true, 'nullable' => true],
        'harvest_date'       => ['type' => 'string', 'optional' => true],
        'process_type'       => ['type' => 'string', 'optional' => true],
        'cherry_kg'          => ['type' => 'number', 'optional' => true],
        'green_kg'           => ['type' => 'number', 'optional' => true],
        'cupping_score'      => ['type' => 'number', 'optional' => true],
        'grade'              => ['type' => 'string', 'optional' => true],
        'status'             => ['type' => 'enum', 'values' => ['received', 'processing', 'dried', 'graded', 'exported'], 'optional' => true],
        'notes'              => ['type' => 'string', 'optional' => true],
    ];

    public static function listBatches(Request $req): void
    {
        $rows = Database::query(
            'SELECT b.*, f.full_name AS farmer_name, ws.name AS station_name
             FROM coffee_batches b
             LEFT JOIN farmers f ON f.id = b.farmer_id
             LEFT JOIN washing_stations ws ON ws.id = b.washing_station_id
             ORDER BY b.created_at DESC'
        );
        Response::json(['data' => $rows]);
    }

    public static function createBatch(Request $req): void
    {
        $b = $req->body;
        $id = Database::insert(
            'INSERT INTO coffee_batches (batch_code, farmer_id, washing_station_id, harvest_date, process_type, cherry_kg, green_kg, cupping_score, grade, status, notes)
             VALUES (?,?,?,?,?,?,?,?,?,?,?)',
            [$b['batch_code'], $b['farmer_id'] ?? null, $b['washing_station_id'] ?? null, $b['harvest_date'] ?? null, $b['process_type'] ?? null,
                $b['cherry_kg'] ?? null, $b['green_kg'] ?? null, $b['cupping_score'] ?? null, $b['grade'] ?? null, $b['status'] ?? 'received', $b['notes'] ?? null]
        );
        $row = Database::one('SELECT * FROM coffee_batches WHERE id = ?', [$id]);
        Response::json(['data' => $row], 201);
    }

    public static function updateBatch(Request $req): void
    {
        $b = $req->body;
        Database::execute(
            'UPDATE coffee_batches SET
               batch_code = COALESCE(?, batch_code), farmer_id = COALESCE(?, farmer_id),
               washing_station_id = COALESCE(?, washing_station_id), harvest_date = COALESCE(?, harvest_date),
               process_type = COALESCE(?, process_type), cherry_kg = COALESCE(?, cherry_kg),
               green_kg = COALESCE(?, green_kg), cupping_score = COALESCE(?, cupping_score),
               grade = COALESCE(?, grade), status = COALESCE(?, status), notes = COALESCE(?, notes)
             WHERE id = ?',
            [$b['batch_code'] ?? null, $b['farmer_id'] ?? null, $b['washing_station_id'] ?? null, $b['harvest_date'] ?? null,
                $b['process_type'] ?? null, $b['cherry_kg'] ?? null, $b['green_kg'] ?? null, $b['cupping_score'] ?? null,
                $b['grade'] ?? null, $b['status'] ?? null, $b['notes'] ?? null, $req->params['id']]
        );
        $row = Database::one('SELECT * FROM coffee_batches WHERE id = ?', [$req->params['id']]);
        if (!$row) {
            throw ApiError::notFound('Batch not found');
        }
        Response::json(['data' => $row]);
    }

    public static function deleteBatch(Request $req): void
    {
        $count = Database::execute('DELETE FROM coffee_batches WHERE id = ?', [$req->params['id']]);
        if (!$count) {
            throw ApiError::notFound('Batch not found');
        }
        Response::json(['message' => 'Batch deleted']);
    }

    // ---- Public traceability ----
    public static function traceProduct(Request $req): void
    {
        $row = Database::one(
            'SELECT p.id, p.name, p.coffee_type, p.process_type, p.roast_level, p.grade, p.cupping_score,
                    p.certification, p.origin_district,
                    ws.name AS washing_station, ws.district AS station_district, ws.sector AS station_sector,
                    ws.altitude_m, b.batch_code, b.harvest_date, b.process_type AS batch_process,
                    b.cupping_score AS batch_cupping, b.grade AS batch_grade,
                    f.full_name AS farmer_name, f.district AS farmer_district, f.certifications AS farmer_certifications
             FROM products p
             LEFT JOIN washing_stations ws ON ws.id = p.washing_station_id
             LEFT JOIN coffee_batches b ON b.id = p.batch_id
             LEFT JOIN farmers f ON f.id = b.farmer_id
             WHERE p.id = ?',
            [$req->params['productId']]
        );
        if (!$row) {
            throw ApiError::notFound('Product not found');
        }
        Response::json(['data' => $row]);
    }

    public static function sustainabilityReport(Request $req): void
    {
        $farmers = Database::one('SELECT COUNT(*) AS total, CAST(COALESCE(SUM(farm_size_ha),0) AS DECIMAL(12,2)) AS total_ha FROM farmers');
        $certified = Database::one("SELECT COUNT(*) AS certified FROM farmers WHERE certifications IS NOT NULL AND certifications <> ''");
        $stations = Database::one('SELECT COUNT(*) AS total FROM washing_stations');
        $byProcess = Database::query(
            "SELECT COALESCE(process_type, 'Unknown') AS process, COUNT(*) AS batches,
                    CAST(COALESCE(SUM(green_kg),0) AS DECIMAL(12,2)) AS green_kg
             FROM coffee_batches GROUP BY process_type ORDER BY batches DESC"
        );
        $avgCupping = Database::one('SELECT CAST(COALESCE(AVG(cupping_score),0) AS DECIMAL(5,2)) AS avg FROM coffee_batches WHERE cupping_score IS NOT NULL');
        Response::json([
            'data' => [
                'farmers'           => $farmers,
                'certified_farmers' => $certified['certified'],
                'washing_stations'  => $stations['total'],
                'by_process'        => $byProcess,
                'avg_cupping_score' => $avgCupping['avg'],
            ],
        ]);
    }
}
