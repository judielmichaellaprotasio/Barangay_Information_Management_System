<?php
declare(strict_types=1);
/**
 * HealthController — liveness / readiness + audit-chain verification
 * (Bims\Health).
 *
 *  GET /api/health            liveness: server + DB reachable.
 *  GET /api/health?deep=1     readiness: also verifies the audit-log hash
 *                             chain (AuditLog::verify) and reports status.
 *
 * Shallow check: read-only, no authentication required, no PII returned.
 * Safe to expose to monitoring / cloud auto-scalers. The DEEP check
 * exposes audit-chain internals, so it requires an authenticated staff
 * session holding `audit.view_detail` (README §4.6: admin only; the same
 * grant the CLI verifier and audit-detail viewers require).
 */

namespace Bims\Health;

use Bims\Core\Database;
use Bims\Core\Request;
use Bims\Core\Response;
use Bims\Models\AuditLog;

final class HealthController
{
    /** GET /api/health — liveness + readiness. */
    public function status(Request $req, array $params = []): never
    {
        $checks = ['server' => 'ok'];
        try {
            Database::one('SELECT 1');
            $checks['database'] = 'ok';
        } catch (\Throwable) {
            $checks['database'] = 'unreachable';
        }

        $deep = $req->query('deep') === '1';
        $auditOk = true;
        if ($deep) {
            // Deep check discloses audit-chain state — gate it like the
            // audit endpoints (401 unauthenticated, 403 without the grant).
            $staff = \Bims\Security\AuthManager::currentStaff();
            if ($staff === null) {
                Response::unauthorized('Authentication required for the deep health check.');
            }
            try {
                \Bims\Security\RBAC::require($staff, 'audit.view_detail');
            } catch (\RuntimeException) {
                Response::forbidden('You are not allowed to run the deep health check.');
            }
            $verify = AuditLog::verify();
            $auditOk = (bool) $verify['ok'];
            $checks['audit_chain'] = $auditOk
                ? 'intact (' . $verify['checked'] . ' rows)'
                : 'BROKEN at audit_id ' . ($verify['brokenAt'] ?? '?');
        }

        $dbOk = ($checks['database'] ?? 'unreachable') === 'ok';
        $healthy = $dbOk && $auditOk;

        Response::json(
            ['ok' => $healthy, 'checks' => $checks, 'timestamp' => date('c')],
            $healthy ? 200 : 503
        );
    }
}
