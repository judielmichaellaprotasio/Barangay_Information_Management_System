<?php
declare(strict_types=1);
/**
 * Request — normalized HTTP input (Bims\Core).
 *
 * Reads JSON bodies and query strings once; exposes typed accessors.
 * This class does NOT sanitize — sanitization/validation belongs to the
 * Security\Validator before any value is used.
 */

namespace Bims\Core;

final class Request
{
    /** @var array<string,mixed> */
    private array $json;
    /** @var array<string,mixed> */
    private array $query;

    public function __construct()
    {
        $raw = file_get_contents('php://input') ?: '';
        $decoded = json_decode($raw, true);
        $this->json = is_array($decoded) ? $decoded : [];
        $this->query = $_GET;
    }

    public function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    /** Route path relative to the front controller, e.g. "auth/login". */
    public function path(): string
    {
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
        // Strip the deployment's /public directory, but preserve API paths
        // whose own route contains a /public segment.
        if (str_starts_with($uri, '/public')) {
            $uri = substr($uri, strlen('/public'));
        } elseif (!str_starts_with($uri, '/api')) {
            $pos = strpos($uri, '/public/');
            if ($pos !== false) {
                $uri = substr($uri, $pos + strlen('/public'));
            }
        }
        return trim($uri, '/');
    }

    public function clientIp(): string
    {
        // Direct remote address only; X-Forwarded-For is client-controlled
        // and must not be trusted for security decisions.
        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }

    public function userAgent(): string
    {
        return substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255);
    }

    /** @return array<string,mixed> */
    public function jsonBody(): array
    {
        return $this->json;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->json[$key] ?? $default;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->query[$key] ?? $default;
    }

    public function bearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (preg_match('/^Bearer\s+(\S+)$/i', $header, $m)) {
            return $m[1];
        }
        return null;
    }

    /** CSRF token from header or JSON body. */
    public function csrfToken(): ?string
    {
        $header = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (is_string($header) && $header !== '') {
            return $header;
        }
        $body = $this->input('csrf_token');
        return is_string($body) && $body !== '' ? $body : null;
    }
}
