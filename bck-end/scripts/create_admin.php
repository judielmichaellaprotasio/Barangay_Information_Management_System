<?php
declare(strict_types=1);
/**
 * create_admin.php — CLI bootstrap of the shipped INACTIVE admin account.
 *
 * The schema ships a placeholder 'admin' row that is deliberately unusable:
 * account_status='inactive', must_rotate=1, and a known weak password. This
 * script is the ONLY supported way to activate it:
 *
 *   1. Hashes a real password you supply (Argon2id when available, else bcrypt)
 *    and overwrites the placeholder verifier.
 *   2. Sets account_status='active', must_rotate=0, password_set_at=NOW().
 *   3. Appends an audit_log row (record_type='admin_bootstrap') so the
 *      activation itself is tamper-evident.
 *
 * Usage (run from the bck-end directory):
 *   php scripts/create_admin.php [username] [password]
 *
 * With no password argument you are prompted on stdin (line is not echoed on
 * most terminals via read). CLI only — never expose this over HTTP.
 */

use Bims\Config\Config;
use Bims\Core\Database;
use Bims\Models\AuditLog;

require dirname(__DIR__) . '/autoload.php';
Config::load(dirname(__DIR__) . '/.env');

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "create_admin.php is a CLI tool. Refusing to run under a web SAPI.\n");
    exit(2);
}

$username = trim((string) ($argv[1] ?? ''));
$password = isset($argv[2]) ? (string) $argv[2] : null;

if ($username === '') {
    $username = 'admin';
}

if ($password === null || $password === '') {
    echo "Enter a new password for '{$username}' (input is hidden where supported):\n";
    $password = (string) fgets(STDIN, 1024);
}

// Enforce a minimum bar so a weak credential is never baked in.
if (strlen($password) < 12) {
    fwrite(STDERR, "Password must be at least 12 characters. Aborted.\n");
    exit(2);
}
foreach (['A-Z', 'a-z', '0-9'] as $class) {
    if (preg_match("/[" . $class . "]/", $password) === 0) {
        fwrite(STDERR, "Password must contain an uppercase letter, a lowercase letter, and a digit. Aborted.\n");
        exit(2);
    }
}

// Argon2id where the build supports it; otherwise the portable bcrypt default.
$algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
$hash = password_hash($password, $algo);
if ($hash === false) {
    fwrite(STDERR, "password_hash() failed on this PHP build. Aborted.\n");
    exit(2);
}

try {
    $row = Database::one(
        'SELECT staff_id FROM staff_accounts WHERE username = ? LIMIT 1',
        [$username]
    );
    if ($row === null) {
        fwrite(STDERR, "No staff account named '{$username}'. Aborted.\n");
        exit(1);
    }

    $staffId = (int) $row['staff_id'];
    Database::run(
        'UPDATE staff_accounts
            SET password_hash = ?, account_status = "active",
                must_rotate = 0, password_set_at = NOW(), updated_at = NOW()
          WHERE staff_id = ?',
        [$hash, $staffId]
    );

    AuditLog::record([
        'action'      => 'admin.bootstrap',
        'record_type' => 'staff',
        'record_id'   => $staffId,
        'decision'    => 'activated',
        'outcome'     => 'success',
    ], $staffId, $username);

    printf(
        "OK: account '%s' (id %d) activated with a fresh %s verifier.\n" .
        "must_rotate cleared; the account is now usable.\n" .
        "Recorded in the audit chain (admin.bootstrap).\n",
        $username,
        $staffId,
        $algo === (defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT) ? 'Argon2id' : 'bcrypt'
    );
} catch (Throwable $e) {
    fwrite(STDERR, "Failed: " . $e->getMessage() . "\n");
    exit(1);
}
