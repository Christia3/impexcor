<?php

/**
 * Tiny path-pattern router. Routes use Express-style params (:id) and carry an
 * ordered list of middleware callables followed by a final handler.
 */
class Router
{
    /** @var array<int,array{method:string,regex:string,keys:string[],stack:array}> */
    private array $routes = [];

    public function add(string $method, string $pattern, array $stack): void
    {
        $keys = [];
        $regex = preg_replace_callback('#:([A-Za-z_][A-Za-z0-9_]*)#', function ($m) use (&$keys) {
            $keys[] = $m[1];
            return '([^/]+)';
        }, $pattern);
        $regex = '#^' . rtrim($regex, '/') . '/?$#';
        $this->routes[] = [
            'method' => strtoupper($method),
            'regex'  => $regex,
            'keys'   => $keys,
            'stack'  => $stack,
        ];
    }

    public function get(string $p, array $s): void
    {
        $this->add('GET', $p, $s);
    }
    public function post(string $p, array $s): void
    {
        $this->add('POST', $p, $s);
    }
    public function put(string $p, array $s): void
    {
        $this->add('PUT', $p, $s);
    }
    public function patch(string $p, array $s): void
    {
        $this->add('PATCH', $p, $s);
    }
    public function delete(string $p, array $s): void
    {
        $this->add('DELETE', $p, $s);
    }

    public function dispatch(Request $req): void
    {
        $pathMatched = false;
        foreach ($this->routes as $route) {
            if (!preg_match($route['regex'], $req->path, $matches)) {
                continue;
            }
            $pathMatched = true;
            if ($route['method'] !== $req->method) {
                continue;
            }

            array_shift($matches);
            foreach ($route['keys'] as $i => $key) {
                $req->params[$key] = urldecode($matches[$i] ?? '');
            }

            foreach ($route['stack'] as $handler) {
                $handler($req);
            }
            return;
        }

        if ($pathMatched) {
            Response::json(['error' => 'Method not allowed'], 405);
        }
        Response::json(['error' => 'Route not found'], 404);
    }
}

/** Middleware factory: validates $req->body against a schema. */
function validate(array $schema): callable
{
    return function (Request $req) use ($schema): void {
        $req->body = Validator::validate($schema, $req->body);
    };
}
