<?php

/**
 * Application error carrying an HTTP status code, mirroring the Node ApiError.
 */
class ApiError extends Exception
{
    public int $statusCode;
    public $details;

    public function __construct(int $statusCode, string $message, $details = null)
    {
        parent::__construct($message);
        $this->statusCode = $statusCode;
        $this->details = $details;
    }

    public static function badRequest(string $message, $details = null): self
    {
        return new self(400, $message, $details);
    }

    public static function unauthorized(string $message = 'Unauthorized'): self
    {
        return new self(401, $message);
    }

    public static function forbidden(string $message = 'Forbidden'): self
    {
        return new self(403, $message);
    }

    public static function notFound(string $message = 'Not found'): self
    {
        return new self(404, $message);
    }

    public static function conflict(string $message = 'Conflict'): self
    {
        return new self(409, $message);
    }
}
