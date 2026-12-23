<?php
declare(strict_types=1);
/**
 * SessionManager — hardened PHP session handling (Bims\Security).
 *
 * - Strict mode, HttpOnly, SameSite=Lax cookies; Secure when configured.
 * - Session id regenerated on privilege change (login).
 * - Idle timeout enforced server-side (doc 07: short-lived sessions).
 * - Custom cookie name to avoid default PHPSESSID fingerprinting.
 */

namespace Bims\Security;

use Bims\Config\Config;

final class SessionManager
{
    private const COOKIE_NAME = 'BIMSSID';
    private const IDLE_TIMEOUT_KEY = '_last_activity';
    private const FINGERPRINT_KEY = '_fingerprint';

    public static function boot(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        $secure = Config::bool('SESSION_SECURE_COOKIES', false);
        $lifetime = Config::int('SESSION_LIFETIME_MINUTES', 60) * 60;

        session_name(self::COOKIE_NAME);
        session_set_cookie_params([
            'lifetime' => 0, // session cookie; server-side timeout governs
            'path'     => '/',
            'domain'   => '',
            'secure'   => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();

        // Bind session to a UA fingerprint — mitigates simple hijack/replay.
        $fp = hash('sha256', $_SERVER['HTTP_USER_AGENT'] ?? '' . '|' . Config::get('APP_KEY', ''));
        if (!isset($_SESSION[self::FINGERPRINT_KEY])) {
            $_SESSION[self::FINGERPRINT_KEY] = $fp;
        } elseif (!hash_equals($_SESSION[self::FINGERPRINT_KEY], $fp)) {
            self::destroy();
            return;
        }

        // Server-side idle timeout.
        $last = $_SESSION[self::IDLE_TIMEOUT_KEY] ?? null;
        if (is_int($last) && (time() - $last) > $lifetime) {
            self::destroy();
            return;
        }
        $_SESSION[self::IDLE_TIMEOUT_KEY] = time();
    }

    /** Call after successful login (privilege change). */
    public static function regenerate(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
    }

    public static function destroy(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $p = session_get_cookie_params();
                setcookie(self::COOKIE_NAME, '', time() - 42000, $p['path'], $p['domain'], (bool) $p['secure'], (bool) $p['httponly']);
            }
            session_destroy();
        }
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        return $_SESSION[$key] ?? $default;
    }

    public static function set(string $key, mixed $value): void
    {
        $_SESSION[$key] = $value;
    }

    public static function forget(string $key): void
    {
        unset($_SESSION[$key]);
    }
}
