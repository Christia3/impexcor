<?php

class UsersController
{
    private const ROLE_NAMES = ['admin', 'sales_manager', 'warehouse_manager', 'customer'];

    public static array $createUserSchema = [
        'full_name' => ['type' => 'string', 'min' => 2],
        'email'     => ['type' => 'email'],
        'password'  => ['type' => 'string', 'min' => 6],
        'phone'     => ['type' => 'string', 'optional' => true],
        'role'      => ['type' => 'enum', 'values' => self::ROLE_NAMES],
    ];

    public static array $updateUserSchema = [
        'full_name' => ['type' => 'string', 'min' => 2, 'optional' => true],
        'phone'     => ['type' => 'string', 'optional' => true],
        'role'      => ['type' => 'enum', 'values' => self::ROLE_NAMES, 'optional' => true],
        'is_active' => ['type' => 'boolean', 'optional' => true],
    ];

    public static array $updateProfileSchema = [
        'full_name' => ['type' => 'string', 'min' => 2, 'optional' => true],
        'phone'     => ['type' => 'string', 'optional' => true],
        'address'   => ['type' => 'string', 'optional' => true],
        'city'      => ['type' => 'string', 'optional' => true],
        'country'   => ['type' => 'string', 'optional' => true],
    ];

    public static function listUsers(Request $req): void
    {
        $q = $req->query;
        $conditions = [];
        $params = [];
        if (!empty($q['role'])) {
            $params[] = $q['role'];
            $conditions[] = 'r.name = ?';
        }
        if (!empty($q['search'])) {
            $params[] = '%' . $q['search'] . '%';
            $params[] = '%' . $q['search'] . '%';
            $conditions[] = '(u.full_name LIKE ? OR u.email LIKE ?)';
        }
        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
        $rows = Database::query(
            "SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.email_verified,
                    r.name AS role, u.created_at
             FROM users u JOIN roles r ON r.id = u.role_id $where
             ORDER BY u.created_at DESC",
            $params
        );
        Response::json(['data' => $rows]);
    }

    public static function getUser(Request $req): void
    {
        $row = Database::one(
            'SELECT u.id, u.full_name, u.email, u.phone, u.is_active, r.name AS role, u.created_at
             FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?',
            [$req->params['id']]
        );
        if (!$row) {
            throw ApiError::notFound('User not found');
        }
        Response::json(['data' => $row]);
    }

    public static function createUser(Request $req): void
    {
        $b = $req->body;
        $role = Database::one('SELECT id FROM roles WHERE name = ?', [$b['role']]);
        if (!$role) {
            throw ApiError::badRequest('Invalid role');
        }
        $passwordHash = Auth::hashPassword($b['password']);
        $phone = $b['phone'] ?? null;
        $id = Database::insert(
            'INSERT INTO users (role_id, full_name, email, password_hash, phone, email_verified)
             VALUES (?, ?, ?, ?, ?, TRUE)',
            [$role['id'], $b['full_name'], $b['email'], $passwordHash, $phone]
        );
        if ($b['role'] === 'customer') {
            Database::execute(
                'INSERT INTO customers (user_id, full_name, email, phone) VALUES (?, ?, ?, ?)',
                [$id, $b['full_name'], $b['email'], $phone]
            );
        }
        $row = Database::one('SELECT id, full_name, email, phone, is_active FROM users WHERE id = ?', [$id]);
        logAudit(['userId' => $req->user['id'], 'action' => 'create_user', 'entity' => 'user', 'entityId' => $id, 'ip' => $req->ip]);
        Response::json(['data' => array_merge($row, ['role' => $b['role']])], 201);
    }

    public static function updateUser(Request $req): void
    {
        $b = $req->body;
        $roleId = null;
        if (!empty($b['role'])) {
            $role = Database::one('SELECT id FROM roles WHERE name = ?', [$b['role']]);
            if (!$role) {
                throw ApiError::badRequest('Invalid role');
            }
            $roleId = $role['id'];
        }
        $isActive = array_key_exists('is_active', $b) ? ($b['is_active'] ? 1 : 0) : null;
        Database::execute(
            'UPDATE users SET
               full_name = COALESCE(?, full_name),
               phone = COALESCE(?, phone),
               role_id = COALESCE(?, role_id),
               is_active = COALESCE(?, is_active),
               updated_at = NOW()
             WHERE id = ?',
            [$b['full_name'] ?? null, $b['phone'] ?? null, $roleId, $isActive, $req->params['id']]
        );
        $row = Database::one('SELECT id, full_name, email, phone, is_active FROM users WHERE id = ?', [$req->params['id']]);
        if (!$row) {
            throw ApiError::notFound('User not found');
        }
        logAudit(['userId' => $req->user['id'], 'action' => 'update_user', 'entity' => 'user', 'entityId' => $req->params['id'], 'ip' => $req->ip]);
        Response::json(['data' => $row]);
    }

    public static function deleteUser(Request $req): void
    {
        if ((int) $req->params['id'] === (int) $req->user['id']) {
            throw ApiError::badRequest('You cannot delete your own account');
        }
        $count = Database::execute('DELETE FROM users WHERE id = ?', [$req->params['id']]);
        if (!$count) {
            throw ApiError::notFound('User not found');
        }
        logAudit(['userId' => $req->user['id'], 'action' => 'delete_user', 'entity' => 'user', 'entityId' => $req->params['id'], 'ip' => $req->ip]);
        Response::json(['message' => 'User deleted']);
    }

    public static function updateProfile(Request $req): void
    {
        $b = $req->body;
        Database::execute(
            'UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), updated_at = NOW() WHERE id = ?',
            [$b['full_name'] ?? null, $b['phone'] ?? null, $req->user['id']]
        );
        Database::execute(
            'UPDATE customers SET
               full_name = COALESCE(?, full_name), phone = COALESCE(?, phone),
               address = COALESCE(?, address), city = COALESCE(?, city), country = COALESCE(?, country)
             WHERE user_id = ?',
            [$b['full_name'] ?? null, $b['phone'] ?? null, $b['address'] ?? null, $b['city'] ?? null, $b['country'] ?? null, $req->user['id']]
        );
        Response::json(['message' => 'Profile updated']);
    }
}
