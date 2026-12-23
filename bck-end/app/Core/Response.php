<?php
declare(strict_types=1);
/**
 * Response — JSON API output with safe error mapping (Bims\Core).
 *
 * Follows Documentation/03 API conventions: stable error codes, safe
 * messages, field paths. Never leaks stack traces, SQL or paths to the
 * client; detailed errors go to storage/logs only when APP_DEBUG=true.
 */

namespace Bims\Core;

final class Response
{
    /** Emit a JSON response and terminate. */
    public static function json(mixed $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function ok(mixed $data): never
    {
        self::json(['ok' => true, 'data' => $data]);
    }

    /** 400 malformed request. */
    public static function badRequest(string $message, array $fields = []): never
    {
        self::json(['ok' => false, 'error' => ['code' => 'bad_request', 'message' => $message, 'fields' => $fields]], 400);
    }

    /** 422 validation failure. */
    public static function unprocessable(string $message, array $fields = []): never
    {
        self::json(['ok' => false, 'error' => ['code' => 'validation_failed', 'message' => $message, 'fields' => $fields]], 422);
    }

    /** 401 absent/expired authentication. */
    public static function unauthorized(string $message = 'Authentication required.'): never
    {
        self::json(['ok' => false, 'error' => ['code' => 'unauthenticated', 'message' => $message]], 401);
    }

    /** 403 denied access (safe to disclose). */
    public static function forbidden(string $message = 'Access denied.'): never
    {
        self::json(['ok' => false, 'error' => ['code' => 'forbidden', 'message' => $message]], 403);
    }

    /** 404 neutral — existence is protected, no differences for missing records. */
    public static function notFound(string $message = 'Not found.'): never
    {
        self::json(['ok' => false, 'error' => ['code' => 'not_found', 'message' => $message]], 404);
    }

    /** 409 stale revision / conflicting state. */
    public static function conflict(string $message = 'State changed; reload and retry.'): never
    {
        self::json(['ok' => false, 'error' => ['code' => 'conflict', 'message' => $message]], 409);
    }

    /** 429 rate limited. */
    public static function tooManyAttempts(int $retryAfterSeconds): never
    {
        header('Retry-After: ' . max(1, $retryAfterSeconds));
        self::json(['ok' => false, 'error' => ['code' => 'rate_limited', 'message' => 'Too many attempts. Try again later.']], 429);
    }

    /** 500 — safe generic body; detail only in server logs. */
    public static function serverError(\Throwable $e): never
    {
        if (\Bims\Config\Config::bool('APP_DEBUG', false)) {
            error_log('[BIMS] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
        }
        self::json(['ok' => false, 'error' => ['code' => 'server_error', 'message' => 'Unexpected error. Please retry.']], 500);
    }
}
