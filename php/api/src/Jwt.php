<?php

/**
 * Minimal JWT (HS256) implementation using PHP built-ins only — a drop-in
 * replacement for the `jsonwebtoken` library used by the Node backend.
 */
class Jwt
{
    public static function sign(array $payload): string
    {
        $cfg = $GLOBALS['config']['jwt'];
        $now = time();
        $payload = array_merge([
            'iat' => $now,
            'exp' => $now + (int) $cfg['expires_in'],
        ], $payload);

        $header = ['alg' => 'HS256', 'typ' => 'JWT'];
        $segments = [
            self::base64UrlEncode(json_encode($header)),
            self::base64UrlEncode(json_encode($payload)),
        ];
        $signingInput = implode('.', $segments);
        $signature = hash_hmac('sha256', $signingInput, $cfg['secret'], true);
        $segments[] = self::base64UrlEncode($signature);

        return implode('.', $segments);
    }

    /**
     * Verify a token and return its payload, or throw ApiError(401).
     */
    public static function verify(string $token): array
    {
        $cfg = $GLOBALS['config']['jwt'];
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw ApiError::unauthorized('Invalid token');
        }
        [$h, $p, $s] = $parts;

        $expected = self::base64UrlEncode(
            hash_hmac('sha256', $h . '.' . $p, $cfg['secret'], true)
        );
        if (!hash_equals($expected, $s)) {
            throw ApiError::unauthorized('Invalid token');
        }

        $payload = json_decode(self::base64UrlDecode($p), true);
        if (!is_array($payload)) {
            throw ApiError::unauthorized('Invalid token');
        }
        if (isset($payload['exp']) && time() >= (int) $payload['exp']) {
            throw ApiError::unauthorized('Token expired');
        }
        return $payload;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        return base64_decode(strtr($data, '-_', '+/')) ?: '';
    }
}
