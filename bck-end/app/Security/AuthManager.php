<?php
declare(strict_types=1);
/**
 * AuthManager — staff authentication (Bims\Security).
 *
 * Login flow (doc 07):
 *  1. Rate-limit check BEFORE touching credentials (uniform failure).
 *  2. Look up active account by username; verify Argon2id/bcrypt hash.
 *  3. Rehash transparently when algorithm/cost upgraded.
 *  4. Open a server-side session record (staff_sessions) with an
 *     unguessable 128-bit token; the DB stores only its SHA-256.
 *  5. Enforce must_rotate: accounts that must rotate their password get
 *     a restricted session (change-password only).
 *
 * Sessions are revocable server-side (logout revokes; an admin can revoke
 * any session via staff_sessions.revoked_at).
 */

namespace Bims\Security;

use Bims\Config\Config;
use Bims\Core\Database;
use RuntimeException;

final class AuthManager
{
    /**
     * Attempt staff login. Returns the staff record + permissions on success.
     * @throws RuntimeException prefixed with the error code
     *   AUTH_LOCKED (429) or AUTH_FAILED (401).
     */
    public static function login(string $username, string $password, string $ip): array
    {
        $blocked = RateLimiter::loginBlocked($username, $ip);
        if ($blocked > 0) {
            RateLimiter::recordLogin($username, $ip, false);
            // Seconds are embedded directly after the code so the
            // controller can pass an int to Response::tooManyAttempts.
            throw new RuntimeException('AUTH_LOCKED: ' . $blocked);
        }

        $row = Database::one(
            'SELECT * FROM staff_accounts WHERE username = ? LIMIT 1',
            [$username]
        );

        // Uniform failure whether or not the username exists (no enumeration).
        $valid = $row !== null
            && $row['account_status'] === 'active'
            && PasswordHasher::verify($password, (string) $row['password_hash']);

        if (!$valid) {
            RateLimiter::recordLogin($username, $ip, false);
            // Lock the account at the consecutive-failure threshold.
            if (RateLimiter::loginBlocked($username, $ip) > 0) {
                Database::run(
                    "UPDATE staff_accounts SET account_status = 'locked' WHERE staff_id = ?",
                    [(int) ($row['staff_id'] ?? 0)]
                );
            }
            throw new RuntimeException('AUTH_FAILED: Invalid username or password.');
        }

        RateLimiter::recordLogin($username, $ip, true);

        // Transparent rehash when parameters upgraded.
        if (PasswordHasher::needsRehash((string) $row['password_hash'])) {
            Database::run(
                'UPDATE staff_accounts SET password_hash = ?, password_set_at = NOW() WHERE staff_id = ?',
                [PasswordHasher::make($password), (int) $row['staff_id']]
            );
        }

        self::openSession((int) $row['staff_id'], $ip);

        $row['permissions'] = RBAC::permissionsForStaff((int) $row['staff_id']);
        // must_rotate: restrict the working session to password rotation only
        // (server-side, not just client-side).
        if ((int) ($row['must_rotate'] ?? 0) === 1) {
            $row['permissions'] = ['staff.password.rotate'];
        }
        return $row;
    }

    /** Create a new staff session row with an unguessable token. */
    private static function openSession(int $staffId, string $ip): void
    {
        $lifetime = Config::int('SESSION_LIFETIME_MINUTES', 60) * 60;
        $token = bin2hex(random_bytes(32)); // 256-bit, carried in the session
        $sessionId = hash('sha256', $token); // DB stores the hash, not the token
        Database::insert(
            'INSERT INTO staff_sessions (session_id, staff_id, issued_at, expires_at, ip_hash, user_agent)
             VALUES (?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? SECOND), ?, ?)',
            [
                $sessionId,
                $staffId,
                $lifetime,
                RateLimiter::hashIp($ip),
                mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
            ]
        );
        SessionManager::regenerate();
        SessionManager::set('auth', [
            'staff_id' => $staffId,
            'session'  => $sessionId,
            'started'  => time(),
        ]);
    }

    /**
     * Validate the current request's session against the server-side
     * registry. Returns staff row (with permissions) or null when the
     * session is missing/revoked/expired.
     */
    public static function currentStaff(): ?array
    {
        $auth = SessionManager::get('auth');
        if (!is_array($auth) || empty($auth['staff_id']) || empty($auth['session'])) {
            return null;
        }
        $row = Database::one(
            "SELECT sa.* FROM staff_sessions ss
               JOIN staff_accounts sa ON sa.staff_id = ss.staff_id
              WHERE ss.session_id = ? AND ss.revoked_at IS NULL
                AND ss.expires_at > NOW()
              LIMIT 1",
            [(string) $auth['session']]
        );
        if ($row === null || $row['account_status'] !== 'active') {
            SessionManager::destroy();
            return null;
        }
        $row['permissions'] = RBAC::permissionsForStaff((int) $row['staff_id']);
        if ((int) ($row['must_rotate'] ?? 0) === 1) {
            $row['permissions'] = ['staff.password.rotate'];
        }
        return $row;
    }

    public static function logout(): void
    {
        $auth = SessionManager::get('auth');
        if (is_array($auth) && !empty($auth['session'])) {
            Database::run(
                'UPDATE staff_sessions SET revoked_at = NOW() WHERE session_id = ? AND revoked_at IS NULL',
                [(string) $auth['session']]
            );
        }
        SessionManager::destroy();
    }

    /**
     * Change password (self-service). Requires permission `staff.password.rotate`
     * unless the account has must_rotate set. Revokes all of this staff
     * member's sessions — they re-login with the new password.
     */
    public static function changePassword(int $staffId, string $newPassword): void
    {
        if (mb_strlen($newPassword) < 10 || mb_strlen($newPassword) > 128) {
            throw new RuntimeException('VALIDATION: Password must be 10-128 characters.');
        }
        Database::run(
            'UPDATE staff_accounts SET password_hash = ?, must_rotate = 0, password_set_at = NOW() WHERE staff_id = ?',
            [PasswordHasher::make($newPassword), $staffId]
        );
        Database::run(
            'UPDATE staff_sessions SET revoked_at = NOW() WHERE staff_id = ? AND revoked_at IS NULL',
            [$staffId]
        );
        SessionManager::destroy();
    }
}
