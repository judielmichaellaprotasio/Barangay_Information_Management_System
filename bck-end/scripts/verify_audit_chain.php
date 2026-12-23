<?php
declare(strict_types=1);
/**
 * verify_audit_chain.php — CLI integrity check for the hash-chained audit log.
 *
 * Re-walks every audit_log row, recomputing each row_hash from the previous
 * row's hash + the canonical payload (AuditLog::verify()). Any edited,
 * inserted-out-of-order, or deleted row breaks the chain and is reported with
 * the offending audit_id.
 *
 * Used by the ops team after every backup/restore drill, and automatically by
 * GET /api/health?deep=1 for super_admin/system_admin.
 *
 * Usage (from the bck-end directory):
 *   php scripts/verify_audit_chain.php
 *
 * Exit codes: 0 = chain intact, 1 = chain broken, 2 = could not connect.
 */

use Bims\Config\Config;
use Bims\Models\AuditLog;

require dirname(__DIR__) . '/autoload.php';
Config::load(dirname(__DIR__) . '/.env');

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "verify_audit_chain.php is a CLI tool. Refusing to run under a web SAPI.\n");
    exit(2);
}

try {
    $result = AuditLog::verify();
} catch (Throwable $e) {
    fwrite(STDERR, "Could not verify chain (DB error): " . $e->getMessage() . "\n");
    exit(2);
}

if ($result['ok']) {
    printf("OK: audit chain intact. %d rows verified from GENESIS to HEAD.\n", $result['checked']);
    exit(0);
}

printf(
    "FAIL: chain broken at audit_id %d after checking %d rows.\n" .
    "This means an audit row was tampered with, or the log was imported out of order.\n" .
    "Investigate immediately: audit_log is append-only; corrections must be new rows.\n",
    $result['brokenAt'] ?? 0,
    $result['checked']
);
exit(1);
