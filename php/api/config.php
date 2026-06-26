<?php
// Impexcor Coffee — PHP backend configuration.
// Values can be overridden with environment variables (set in Apache/XAMPP or
// your shell). The defaults match a standard XAMPP MySQL install.

return [
    'db' => [
        'host'     => getenv('DB_HOST') ?: '127.0.0.1',
        'port'     => getenv('DB_PORT') ?: '3306',
        'name'     => getenv('DB_NAME') ?: 'impexcor',
        'user'     => getenv('DB_USER') ?: 'root',
        // XAMPP's MySQL root password is empty by default.
        'password' => getenv('DB_PASSWORD') !== false ? getenv('DB_PASSWORD') : '',
    ],
    'jwt' => [
        'secret'     => getenv('JWT_SECRET') ?: 'change-me-in-production',
        // Token lifetime in seconds (7 days, matching the original API).
        'expires_in' => 7 * 24 * 60 * 60,
    ],
    'client_url' => getenv('CLIENT_URL') ?: 'http://localhost',
];
