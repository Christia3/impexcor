<?php

/**
 * Authentication & authorization middleware factories, mirroring the Node
 * `authenticate`, `authorize` and `optionalAuth` middleware.
 */
class Auth
{
    public static function hashPassword(string $plain): string
    {
        return password_hash($plain, PASSWORD_BCRYPT, ['cost' => 10]);
    }

    public static function verifyPassword(string $plain, string $hash): bool
    {
        return password_verify($plain, $hash);
    }

    private static function bearerToken(Request $req): ?string
    {
        $header = $req->header('authorization') ?? '';
        if (strpos($header, 'Bearer ') === 0) {
            return substr($header, 7);
        }
        return null;
    }

    /** Returns a middleware that requires a valid token and sets $req->user. */
    public static function authenticate(): callable
    {
        return function (Request $req): void {
            $token = self::bearerToken($req);
            if ($token === null) {
                throw ApiError::unauthorized('Missing authentication token');
            }
            try {
                $payload = Jwt::verify($token);
            } catch (ApiError $e) {
                throw ApiError::unauthorized('Invalid or expired token');
            }
            $user = Database::one(
                'SELECT u.id, u.full_name, u.email, u.is_active, r.name AS role
                 FROM users u JOIN roles r ON r.id = u.role_id
                 WHERE u.id = ?',
                [$payload['sub'] ?? 0]
            );
            if (!$user || !$user['is_active']) {
                throw ApiError::unauthorized('Account not found or inactive');
            }
            $req->user = $user;
        };
    }

    /** Returns a middleware that restricts the route to the given roles. */
    public static function authorize(string ...$roles): callable
    {
        return function (Request $req) use ($roles): void {
            if (!$req->user) {
                throw ApiError::unauthorized();
            }
            if ($roles && !in_array($req->user['role'], $roles, true)) {
                throw ApiError::forbidden('You do not have access to this resource');
            }
        };
    }

    /** Optional auth: sets $req->user when a valid token is present. */
    public static function optionalAuth(): callable
    {
        return function (Request $req): void {
            $token = self::bearerToken($req);
            if ($token === null) {
                return;
            }
            try {
                $payload = Jwt::verify($token);
                $user = Database::one(
                    'SELECT u.id, u.full_name, u.email, r.name AS role
                     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?',
                    [$payload['sub'] ?? 0]
                );
                if ($user) {
                    $req->user = $user;
                }
            } catch (Throwable $e) {
                // ignore invalid token for optional auth
            }
        };
    }
}
