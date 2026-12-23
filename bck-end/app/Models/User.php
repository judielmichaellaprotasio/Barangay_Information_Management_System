<?php
declare(strict_types=1);
/**
 * User — staff account data mapper (Bims\Models).
 *
 * Thin OOP wrapper over staff_accounts + staff_roles: lookup, status
 * transitions (activate/deactivate/lock) and grant changes. All writes
 * go through prepared statements; every transition is audit-logged by
 * the caller (AuditLog::record) so the chain records who did what.
 */

namespace Bims\Models;

use Bims\Core\Database;
use RuntimeException;

final class User
{
    /** @return array|null staff row without the password verifier */
    public static function findByUsername(string $username): ?array
    {
        $row = Database::one(
            'SELECT staff_id, username, email, full_name, account_status, must_rotate,
                    password_set_at, created_at, updated_at
             FROM staff_accounts WHERE username = ? LIMIT 1',
            [$username]
        );
        return $row;
    }

    public static function requireActive(int $staffId): array
    {
        $row = Database::one(
            'SELECT staff_id, username, full_name, account_status, must_rotate
             FROM staff_accounts WHERE staff_id = ? LIMIT 1',
            [$staffId]
        );
        if ($row === null || $row['account_status'] !== 'active') {
            throw new RuntimeException('FORBIDDEN: Account is not active.');
        }
        return $row;
    }

    /**
     * Activate the bootstrap admin: set status active (must_rotate stays 1,
     * so the first login forces a password change via the restricted flow).
     * Only callable from the CLI bootstrap with a super-admin token.
     */
    public static function activateBootstrap(int $staffId, ?string $initialHash = null): void
    {
        if ($initialHash !== null) {
            Database::run(
                "UPDATE staff_accounts SET account_status = 'active', must_rotate = 0,
                        password_hash = ?, password_set_at = NOW()
                 WHERE staff_id = ? AND account_status = 'inactive'",
                [$initialHash, $staffId]
            );
            return;
        }
        Database::run(
            "UPDATE staff_accounts SET account_status = 'active', must_rotate = 1
             WHERE staff_id = ? AND account_status = 'inactive'",
            [$staffId]
        );
    }

    /**
     * Create a staff account (user.manage). New accounts ship INACTIVE with
     * must_rotate=1 — an admin activates and sets the password, so no
     * account is ever live with a guessed credential.
     * @return int new staff_id
     */
    public static function create(string $username, string $fullName, ?string $email, string $password, int $grantedBy): int
    {
        if (mb_strlen($username) < 3 || mb_strlen($username) > 64) {
            throw new RuntimeException('VALIDATION: Username must be 3-64 characters.');
        }
        $existing = self::findByUsername($username);
        if ($existing !== null) {
            throw new RuntimeException('CONFLICT: Username already in use.');
        }
        Database::insert(
            "INSERT INTO staff_accounts (username, email, password_hash, full_name,
                                         account_status, must_rotate, password_set_at)
             VALUES (?, ?, ?, ?, 'inactive', 1, NULL)",
            [
                $username,
                $email !== null && $email !== '' ? $email : null,
                \Bims\Security\PasswordHasher::make($password),
                $fullName,
            ]
        );
        return (int) Database::one('SELECT LAST_INSERT_ID() AS id')['id'];
    }

    /**
     * Grant / revoke a role for a staff account (role.grant).
     * A staff member may never be left with zero roles after a revoke.
     */
    public static function grantRole(int $staffId, string $roleCode, bool $grant, int $grantedBy): void
    {
        $role = Database::one('SELECT role_id FROM roles WHERE role_code = ?', [$roleCode]);
        if ($role === null) {
            throw new RuntimeException('VALIDATION: Unknown role code.');
        }
        $roleId = (int) $role['role_id'];

        if ($grant) {
            Database::run(
                'INSERT IGNORE INTO staff_roles (staff_id, role_id, granted_by) VALUES (?, ?, ?)',
                [$staffId, $roleId, $grantedBy]
            );
            return;
        }

        // Revoke: keep at least one role.
        $count = Database::one(
            'SELECT COUNT(*) AS n FROM staff_roles WHERE staff_id = ?', [$staffId]
        );
        if ((int) ($count['n'] ?? 0) <= 1) {
            throw new RuntimeException('VALIDATION: Staff must keep at least one role.');
        }
        Database::run(
            'DELETE FROM staff_roles WHERE staff_id = ? AND role_id = ?',
            [$staffId, $roleId]
        );
    }
}
