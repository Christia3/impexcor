<?php

class AuthController
{
    public static array $registerSchema = [
        'full_name' => ['type' => 'string', 'min' => 2],
        'email'     => ['type' => 'email'],
        'password'  => ['type' => 'string', 'min' => 6],
        'phone'     => ['type' => 'string', 'optional' => true],
    ];

    public static array $loginSchema = [
        'email'    => ['type' => 'email'],
        'password' => ['type' => 'string', 'min' => 1],
    ];

    public static array $forgotSchema = [
        'email' => ['type' => 'email'],
    ];

    public static array $resetSchema = [
        'token'    => ['type' => 'string', 'min' => 10],
        'password' => ['type' => 'string', 'min' => 6],
    ];

    public static array $changePasswordSchema = [
        'current_password' => ['type' => 'string', 'min' => 1],
        'new_password'     => ['type' => 'string', 'min' => 6],
    ];

    private static function sanitize(array $user): array
    {
        unset(
            $user['password_hash'],
            $user['verification_token'],
            $user['reset_token'],
            $user['reset_token_expires']
        );
        return $user;
    }

    public static function register(Request $req): void
    {
        $b = $req->body;
        $exists = Database::one('SELECT id FROM users WHERE email = ?', [$b['email']]);
        if ($exists) {
            throw ApiError::conflict('Email already registered');
        }

        $passwordHash = Auth::hashPassword($b['password']);
        $verificationToken = bin2hex(random_bytes(24));
        $phone = $b['phone'] ?? null;

        Database::begin();
        try {
            $role = Database::one("SELECT id FROM roles WHERE name = 'customer'");
            $userId = Database::insert(
                'INSERT INTO users (role_id, full_name, email, password_hash, phone, verification_token)
                 VALUES (?, ?, ?, ?, ?, ?)',
                [$role['id'], $b['full_name'], $b['email'], $passwordHash, $phone, $verificationToken]
            );
            Database::execute(
                'INSERT INTO customers (user_id, full_name, email, phone) VALUES (?, ?, ?, ?)',
                [$userId, $b['full_name'], $b['email'], $phone]
            );
            Database::commit();
        } catch (Throwable $e) {
            Database::rollback();
            throw $e;
        }

        $user = Database::one('SELECT * FROM users WHERE id = ?', [$userId]);

        sendEmailStub($b['email'], 'Verify your Impexcor account',
            "Welcome {$b['full_name']}! Verify your email: " . clientUrl() . "/verify/$verificationToken");
        notifyRoles(['admin'], [
            'type'    => 'registration',
            'title'   => 'New customer registration',
            'message' => "{$b['full_name']} ({$b['email']}) registered.",
        ]);
        logAudit(['userId' => $userId, 'action' => 'register', 'entity' => 'user', 'entityId' => $userId, 'ip' => $req->ip]);

        $token = Jwt::sign(['sub' => $userId, 'role' => 'customer']);
        Response::json(['token' => $token, 'user' => array_merge(self::sanitize($user), ['role' => 'customer'])], 201);
    }

    public static function login(Request $req): void
    {
        $b = $req->body;
        $user = Database::one(
            'SELECT u.*, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE email = ?',
            [$b['email']]
        );
        if (!$user) {
            throw ApiError::unauthorized('Invalid credentials');
        }
        if (!$user['is_active']) {
            throw ApiError::forbidden('Account is disabled');
        }
        if (!Auth::verifyPassword($b['password'], $user['password_hash'])) {
            throw ApiError::unauthorized('Invalid credentials');
        }

        logAudit(['userId' => $user['id'], 'action' => 'login', 'entity' => 'user', 'entityId' => $user['id'], 'ip' => $req->ip]);
        $token = Jwt::sign(['sub' => $user['id'], 'role' => $user['role']]);
        Response::json(['token' => $token, 'user' => self::sanitize($user)]);
    }

    public static function me(Request $req): void
    {
        $row = Database::one(
            'SELECT u.id, u.full_name, u.email, u.phone, u.email_verified, r.name AS role,
                    c.id AS customer_id, c.address, c.city, c.country, c.loyalty_points
             FROM users u JOIN roles r ON r.id = u.role_id
             LEFT JOIN customers c ON c.user_id = u.id
             WHERE u.id = ?',
            [$req->user['id']]
        );
        Response::json(['user' => $row]);
    }

    public static function verifyEmail(Request $req): void
    {
        $count = Database::execute(
            'UPDATE users SET email_verified = TRUE, verification_token = NULL WHERE verification_token = ?',
            [$req->params['token']]
        );
        if (!$count) {
            throw ApiError::badRequest('Invalid verification token');
        }
        Response::json(['message' => 'Email verified']);
    }

    public static function forgotPassword(Request $req): void
    {
        $token = bin2hex(random_bytes(24));
        Database::execute(
            "UPDATE users SET reset_token = ?, reset_token_expires = NOW() + INTERVAL 1 HOUR WHERE email = ?",
            [$token, $req->body['email']]
        );
        $row = Database::one('SELECT id, email FROM users WHERE reset_token = ?', [$token]);
        if ($row) {
            sendEmailStub($row['email'], 'Reset your password', 'Reset link: ' . clientUrl() . "/reset/$token");
        }
        Response::json(['message' => 'If the account exists, a reset link has been sent.']);
    }

    public static function resetPassword(Request $req): void
    {
        $passwordHash = Auth::hashPassword($req->body['password']);
        $count = Database::execute(
            'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL
             WHERE reset_token = ? AND reset_token_expires > NOW()',
            [$passwordHash, $req->body['token']]
        );
        if (!$count) {
            throw ApiError::badRequest('Invalid or expired reset token');
        }
        Response::json(['message' => 'Password updated']);
    }

    public static function changePassword(Request $req): void
    {
        $row = Database::one('SELECT password_hash FROM users WHERE id = ?', [$req->user['id']]);
        if (!Auth::verifyPassword($req->body['current_password'], $row['password_hash'])) {
            throw ApiError::badRequest('Current password is incorrect');
        }
        $passwordHash = Auth::hashPassword($req->body['new_password']);
        Database::execute('UPDATE users SET password_hash = ? WHERE id = ?', [$passwordHash, $req->user['id']]);
        Response::json(['message' => 'Password changed']);
    }
}
