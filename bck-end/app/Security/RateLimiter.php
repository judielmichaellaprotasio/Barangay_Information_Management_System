<?php
declare(strict_types=1);
/**
 * RateLimiter — DB-backed throttling (Bims\Security).
 *
 * Covers staff login (login_attempts) and private request access
 * (access_attempts). IPs are stored hashed — raw IPs are not persisted.
 */

namespace Bims\Security;

use Bims\Core\Database;

final class RateLimiter
{
    private const IP_SALT_PREFIX = 'bims-ip';

    /** Hash an IP with a server-side secret so DB leaks don't expose it. */
    public static function hashIp(string $ip): string
    {
        $key = \Bims\Config\Config::appKey();
        return hash_hmac('sha256', $ip, $key . self::IP_SALT_PREFIX);
    }

    public static function recordLogin(string $identifier, string $ip, bool $success): void
    {
        Database::insert(
            'INSERT INTO login_attempts (identifier, ip_hash, success) VALUES (?, ?, ?)',
            [$identifier, self::hashIp($ip), $success ? 1 : 0]
        );
    }

    public static function recordAccess(string $requestRef, string $ip, bool $success): void
    {
        Database::insert(
            'INSERT INTO access_attempts (request_ref, ip_hash, success) VALUES (?, ?, ?)',
            [$requestRef, self::hashIp($ip), $success ? 1 : 0]
        );
    }

    /**
     * Consecutive-failure lockout check for one identifier.
     * Returns seconds remaining in lockout, or 0 when allowed.
     */
    public static function loginBlocked(string $identifier, string $ip): int
    {
        $max = \Bims\Config\Config::int('AUTH_MAX_ATTEMPTS', 5);
        $window = \Bims\Config\Config::int('AUTH_LOCKOUT_MINUTES', 15) * 60;
        $since = date('Y-m-d H:i:s', time() - $window);

        $row = Database::one(
            'SELECT COUNT(*) AS fails FROM login_attempts
             WHERE identifier = ? AND success = 0 AND attempted_at >= ?',
            [$identifier, $since]
        );
        $fails = (int) ($row['fails'] ?? 0);

        if ($fails < $max) {
            return 0;
        }

        // Block until the oldest relevant failure ages out of the window.
        $oldest = Database::one(
            'SELECT MIN(attempted_at) AS t FROM login_attempts
             WHERE identifier = ? AND success = 0 AND attempted_at >= ?',
            [$identifier, $since]
        );
        $oldestTs = strtotime((string) ($oldest['t'] ?? 'now'));
        return max(1, ($oldestTs + $window) - time());
    }

    /** Sliding-window cap for public lookups (request ref + IP). */
    public static function accessBlocked(string $requestRef, string $ip): int
    {
        $max = \Bims\Config\Config::int('AUTH_MAX_ATTEMPTS', 5);
        $window = 10 * 60; // 10 minutes for public endpoints
        $since = date('Y-m-d H:i:s', time() - $window);

        $row = Database::one(
            'SELECT COUNT(*) AS fails FROM access_attempts
             WHERE request_ref = ? AND success = 0 AND attempted_at >= ? AND ip_hash = ?',
            [$requestRef, $since, self::hashIp($ip)]
        );
        return ((int) ($row['fails'] ?? 0)) >= $max ? $window : 0;
    }
}
