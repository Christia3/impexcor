<?php

/**
 * Response helpers. Each terminal helper throws StopResponse so the router can
 * cleanly end the middleware/handler chain after output is sent.
 */
class StopResponse extends Exception
{
}

class Response
{
    public static function json($data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        throw new StopResponse();
    }

    public static function noContent(): void
    {
        http_response_code(204);
        throw new StopResponse();
    }

    /**
     * Send raw binary (PDF, PNG, XLSX) as an attachment/inline file.
     */
    public static function file(string $bytes, string $contentType, ?string $filename = null, bool $inline = false): void
    {
        http_response_code(200);
        header('Content-Type: ' . $contentType);
        header('Content-Length: ' . strlen($bytes));
        if ($filename !== null) {
            $disposition = $inline ? 'inline' : 'attachment';
            header(sprintf('Content-Disposition: %s; filename="%s"', $disposition, $filename));
        }
        echo $bytes;
        throw new StopResponse();
    }
}
