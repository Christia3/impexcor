<?php

/**
 * Lightweight request object passed to middleware and controllers.
 * Mirrors the parts of the Express `req` the controllers rely on:
 * params, query, body, user, ip.
 */
class Request
{
    public string $method;
    public string $path;
    /** @var array<string,string> route params, e.g. :id */
    public array $params = [];
    /** @var array<string,mixed> query string ($_GET) */
    public array $query = [];
    /** @var array<string,mixed> parsed JSON body */
    public array $body = [];
    public ?array $user = null;
    public string $ip = '';
    /** @var array<string,string> */
    public array $headers = [];

    public static function capture(): self
    {
        $req = new self();
        $req->method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

        // Resolve the path relative to the API base (front controller).
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
        $script = $_SERVER['SCRIPT_NAME'] ?? '';
        $base = rtrim(str_replace('/index.php', '', $script), '/'); // e.g. /impexcor/api
        if ($base !== '' && strpos($uri, $base) === 0) {
            $uri = substr($uri, strlen($base));
        }
        $req->path = '/' . trim($uri, '/');

        $req->query = $_GET;
        $req->ip = $_SERVER['REMOTE_ADDR'] ?? '';
        $req->headers = self::collectHeaders();

        $raw = file_get_contents('php://input');
        if ($raw !== '' && $raw !== false) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $req->body = $decoded;
            }
        }
        if (!$req->body && !empty($_POST)) {
            $req->body = $_POST;
        }

        return $req;
    }

    public function header(string $name): ?string
    {
        return $this->headers[strtolower($name)] ?? null;
    }

    private static function collectHeaders(): array
    {
        $headers = [];
        foreach ($_SERVER as $key => $value) {
            if (strpos($key, 'HTTP_') === 0) {
                $name = strtolower(str_replace('_', '-', substr($key, 5)));
                $headers[$name] = $value;
            }
        }
        // Some Apache setups expose Authorization separately.
        if (!isset($headers['authorization'])) {
            if (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
                $headers['authorization'] = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
            } elseif (function_exists('apache_request_headers')) {
                foreach (apache_request_headers() as $k => $v) {
                    if (strtolower($k) === 'authorization') {
                        $headers['authorization'] = $v;
                    }
                }
            }
        }
        return $headers;
    }
}
