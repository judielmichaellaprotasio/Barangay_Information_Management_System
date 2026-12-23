<?php
declare(strict_types=1);
/**
 * RBAC — role-based access control (Bims\Security).
 *
 * Permissions are loaded from the staff_roles → role_permissions →
 * permissions chain per request (fresh data; grant changes take effect
 * on the next request). Doc 07 requires re-checking grants for mutating
 * actions even mid-transaction: use RBAC::require() at the point of the
 * write, not only at the controller edge.
 *
 * No cached global lists: a revocation of a permission is effective
 * immediately, and no stale in-memory copy can outlive its grant.
 */

namespace Bims\Security;

use Bims\Core\Database;
use Bims\Core\Response;
use RuntimeException;

final class RBAC
{
    /** @return list<string> perm_codes granted to this staff account */
    public static function permissionsForStaff(int $staffId): array
    {
        $rows = Database::all(
            'SELECT p.perm_code
               FROM staff_roles sr
               JOIN role_permissions rp ON rp.role_id = sr.role_id
               JOIN permissions p      ON p.permission_id = rp.permission_id
              WHERE sr.staff_id = ?
              ORDER BY p.perm_code',
            [$staffId]
        );
        $codes = array_map(static fn (array $r): string => $r['perm_code'], $rows);
        // Deterministic, no duplicates (staff may hold multiple roles).
        return array_values(array_unique($codes));
    }

    /** @return list<string> role codes held by this staff account */
    public static function rolesForStaff(int $staffId): array
    {
        $rows = Database::all(
            'SELECT r.role_code
               FROM staff_roles sr
               JOIN roles r ON r.role_id = sr.role_id
              WHERE sr.staff_id = ?
              ORDER BY r.role_code',
            [$staffId]
        );
        return array_map(static fn (array $r): string => $r['role_code'], $rows);
    }

    /**
     * Gate a mutating operation. `context` is the staff row returned by
     * AuthManager::currentStaff()/login() — it carries both 'permissions'
     * and 'roles'. Throws a RuntimeException with a FORBIDDEN prefix so
     * controllers map it to 403.
     *
     * Call this again at each privilege boundary (e.g. before a release
     * gate, before credential issuance) — doc 07 "re-check grants".
     */
    public static function require(array $context, string $permCode): void
    {
        if (in_array($permCode, $context['permissions'] ?? [], true)) {
            return;
        }
        // super_admin implicitly holds everything (break-glass role).
        if (in_array('super_admin', $context['roles'] ?? [], true)) {
            return;
        }
        throw new RuntimeException('FORBIDDEN: Permission required: ' . $permCode . '.');
    }
}
