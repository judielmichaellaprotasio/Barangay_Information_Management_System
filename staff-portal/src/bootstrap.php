<?php
declare(strict_types=1);

$configuredEnvironment = getenv('BIMS_APP_ENV');
$environment = is_string($configuredEnvironment) ? $configuredEnvironment : '';
$isDevelopment = $environment === 'development';

ini_set('display_errors', '0');
ini_set('log_errors', '1');

set_exception_handler(static function (Throwable $exception) use ($isDevelopment): void {
    if ($isDevelopment) {
        error_log((string) $exception);
    } else {
        error_log(sprintf(
            'Uncaught %s at %s:%d',
            get_class($exception),
            basename($exception->getFile()),
            $exception->getLine()
        ));
    }

    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: text/plain; charset=UTF-8');
    }

    echo 'A server error occurred.';
});

function bims_required_env(string $name): string
{
    $value = getenv($name);
    if (!is_string($value) || $value === '') {
        throw new RuntimeException('Required server configuration is missing: ' . $name);
    }

    return $value;
}

function bims_integer_env(string $name, int $default, int $minimum, int $maximum): int
{
    $value = getenv($name);
    if ($value === false || $value === '') {
        return $default;
    }

    $integer = filter_var($value, FILTER_VALIDATE_INT);
    if ($integer === false || $integer < $minimum || $integer > $maximum) {
        throw new RuntimeException($name . ' is outside the allowed range.');
    }

    return $integer;
}

if (!in_array($environment, ['development', 'production'], true)) {
    throw new RuntimeException('BIMS_APP_ENV must be development or production.');
}

spl_autoload_register(static function (string $class): void {
    $prefix = 'Bims\\';
    if (strncmp($class, $prefix, strlen($prefix)) !== 0) {
        return;
    }

    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
header('Cache-Control: no-store, private');
header("Content-Security-Policy: default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; script-src 'self'; style-src 'self'");

if (!extension_loaded('pdo_mysql')) {
    throw new RuntimeException('The pdo_mysql PHP extension is required.');
}

$dsn = bims_required_env('BIMS_DB_DSN');
if (strpos($dsn, 'mysql:') !== 0) {
    throw new RuntimeException('BIMS_DB_DSN must use the MySQL PDO driver.');
}

$databaseUser = bims_required_env('BIMS_DB_USER');
$databasePassword = bims_required_env('BIMS_DB_PASSWORD');
$fingerprintKey = bims_required_env('BIMS_LOG_HMAC_KEY');
if (strlen($fingerprintKey) < 32) {
    throw new RuntimeException('BIMS_LOG_HMAC_KEY must be at least 32 bytes.');
}
$cookieSecureSetting = bims_required_env('BIMS_SESSION_COOKIE_SECURE');
if (!in_array($cookieSecureSetting, ['0', '1'], true)) {
    throw new RuntimeException('BIMS_SESSION_COOKIE_SECURE must be 0 or 1.');
}
if ($environment === 'production' && $cookieSecureSetting !== '1') {
    throw new RuntimeException('Secure session cookies are required in production.');
}

session_name('BIMSSTAFFSESSID');
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $cookieSecureSetting === '1',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

$pdo = new PDO($dsn, $databaseUser, $databasePassword, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

$securityEventLogger = new Bims\Logging\SecurityEventLogger($pdo, $fingerprintKey);
$staffRepository = new Bims\Auth\StaffRepository($pdo);
$loginRateLimiter = new Bims\Security\LoginRateLimiter(
    $pdo,
    $fingerprintKey,
    bims_integer_env('BIMS_LOGIN_MAX_ATTEMPTS', 5, 2, 100),
    bims_integer_env('BIMS_LOGIN_WINDOW_SECONDS', 900, 60, 86400),
    bims_integer_env('BIMS_LOGIN_BLOCK_SECONDS', 900, 60, 86400)
);
$authService = new Bims\Auth\AuthService(
    $staffRepository,
    $loginRateLimiter,
    $securityEventLogger
);

require_once __DIR__ . '/auth.php';
