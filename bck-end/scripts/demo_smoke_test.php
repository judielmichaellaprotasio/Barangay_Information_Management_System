<?php
declare(strict_types=1);

/**
 * Demo smoke test for the XAMPP backend.
 *
 * Usage:
 *   C:\xampp\php\php.exe scripts\demo_smoke_test.php
 */

use Bims\Config\Config;
use Bims\Core\Database;
use Bims\Core\Request;
use Bims\Models\AuditLog;

require dirname(__DIR__) . '/autoload.php';
Config::load(dirname(__DIR__) . '/.env');

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "demo_smoke_test.php is a CLI tool.\n");
    exit(2);
}

$failed = 0;

function check(string $name, callable $test): void
{
    global $failed;
    try {
        $test();
        echo "PASS: {$name}\n";
    } catch (Throwable $e) {
        $failed++;
        echo "FAIL: {$name} - {$e->getMessage()}\n";
    }
}

function expectSame(mixed $expected, mixed $actual, string $message): void
{
    if ($expected !== $actual) {
        throw new RuntimeException($message . " Expected: {$expected}; actual: {$actual}");
    }
}

check('APP_KEY is valid', static function (): void {
    $key = Config::appKey();
    expectSame(32, strlen($key), 'APP_KEY must decode to 32 bytes.');
});

check('MariaDB connection works', static function (): void {
    $row = Database::one('SELECT 1 AS ok');
    expectSame(1, (int) ($row['ok'] ?? 0), 'Database probe failed.');
});

check('BIMS schema is present', static function (): void {
    $row = Database::one(
        'SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE()'
    );
    if ((int) ($row['n'] ?? 0) < 35) {
        throw new RuntimeException('BIMS schema tables are missing.');
    }
});

check('Public API path remains intact', static function (): void {
    $cases = [
        '/api/public/requests/ABC' => 'api/public/requests/ABC',
        '/public/api/public/requests/ABC' => 'api/public/requests/ABC',
        '/bck-end/public/api/public/requests/ABC' => 'api/public/requests/ABC',
    ];
    foreach ($cases as $uri => $expected) {
        $_SERVER['REQUEST_URI'] = $uri;
        expectSame($expected, (new Request())->path(), "Path normalization failed for {$uri}.");
    }
});

check('Audit chain is intact', static function (): void {
    $result = AuditLog::verify();
    if (!($result['ok'] ?? false)) {
        throw new RuntimeException('Audit chain verification failed.');
    }
});

if ($failed > 0) {
    fwrite(STDERR, "{$failed} smoke test(s) failed.\n");
    exit(1);
}

echo "All demo smoke tests passed.\n";
