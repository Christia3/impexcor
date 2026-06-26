<?php

/**
 * Thin PDO wrapper that mirrors the small query helper used by the original
 * Node backend (a single `query()` entry point plus transaction helpers).
 */
class Database
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo === null) {
            $cfg = $GLOBALS['config']['db'];
            $dsn = sprintf(
                'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
                $cfg['host'],
                $cfg['port'],
                $cfg['name']
            );
            self::$pdo = new PDO($dsn, $cfg['user'], $cfg['password'], [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                // Native types: INT columns -> int, so boolean (tinyint) flags
                // come back as 0/1 and counts as integers.
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
            // Relax ONLY_FULL_GROUP_BY so the GROUP BY ... by primary key
            // queries (valid in PostgreSQL) behave the same way here.
            self::$pdo->exec("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION'");
        }
        return self::$pdo;
    }

    /**
     * Normalize bind parameters: PDO would otherwise bind PHP `false` to an
     * empty string, which a strict MySQL rejects for INT/tinyint columns.
     */
    private static function norm(array $params): array
    {
        foreach ($params as $k => $v) {
            if (is_bool($v)) {
                $params[$k] = $v ? 1 : 0;
            }
        }
        return $params;
    }

    /**
     * Run a query with positional (?) parameters and return all rows.
     */
    public static function query(string $sql, array $params = []): array
    {
        $stmt = self::pdo()->prepare($sql);
        $stmt->execute(self::norm($params));
        if ($stmt->columnCount() === 0) {
            return [];
        }
        return $stmt->fetchAll();
    }

    /**
     * Run a query and return the first row (or null).
     */
    public static function one(string $sql, array $params = []): ?array
    {
        $rows = self::query($sql, $params);
        return $rows[0] ?? null;
    }

    /**
     * Execute a statement and return the number of affected rows.
     */
    public static function execute(string $sql, array $params = []): int
    {
        $stmt = self::pdo()->prepare($sql);
        $stmt->execute(self::norm($params));
        return $stmt->rowCount();
    }

    /**
     * Insert a row and return the new auto-increment id.
     */
    public static function insert(string $sql, array $params = []): int
    {
        $stmt = self::pdo()->prepare($sql);
        $stmt->execute(self::norm($params));
        return (int) self::pdo()->lastInsertId();
    }

    public static function begin(): void
    {
        self::pdo()->beginTransaction();
    }

    public static function commit(): void
    {
        self::pdo()->commit();
    }

    public static function rollback(): void
    {
        if (self::pdo()->inTransaction()) {
            self::pdo()->rollBack();
        }
    }
}
