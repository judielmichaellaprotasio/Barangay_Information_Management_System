<?php
declare(strict_types=1);
/**
 * Config — environment-driven configuration (Bims\Config).
 *
 * Loads .env from the bck-end root (demo/XAMPP) or falls back to real
 * environment variables (cloud). All values are exposed via Config::get()
 * dot notation. Secrets are never hardcoded; APP_KEY must be provided.
 */

namespace Bims\Config;

final class Config
{
    /** @var array<string,string> */
    private static array $env = [];
    private static bool $loaded = false;

    public static function load(?string $envPath = null): void
    {
        if (self::$loaded) {
            return;
        }
        self::$loaded = true;

        $base = $envPath ?? dirname(__DIR__) . DIRECTORY_SEPARATOR . '.env';
        if (is_readable($base)) {
            foreach (file($base, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
                $line = trim($line);
                if ($line === '' || str_starts_with($line, '#')) {
                    continue;
                }
                $eq = strpos($line, '=');
                if ($eq === false) {
                    continue;
                }
                $key = trim(substr($line, 0, $eq));
                $val = trim(substr($line, $eq + 1));
                // Strip optional surrounding quotes.
                if (strlen($val) >= 2 && ($val[0] === '"' || $val[0] === "'") && $val[0] === $val[-1]) {
                    $val = substr($val, 1, -1);
                }
                self::$env[$key] = $val;
            }
        }
        // Real environment variables win (cloud hosts inject secrets there).
        foreach ($_ENV as $k => $v) {
            self::$env[$k] = (string) $v;
        }
    }

    /** Get a config value using dot notation, e.g. Config::get('DB_HOST'). */
    public static function get(string $key, ?string $default = null): ?string
    {
        self::load();
        return self::$env[$key] ?? $default;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $v = self::get($key);
        if ($v === null) {
            return $default;
        }
        return in_array(strtolower($v), ['1', 'true', 'yes', 'on'], true);
    }

    public static function int(string $key, int $default): int
    {
        $v = self::get($key);
        return $v === null ? $default : (int) $v;
    }

    /** Decode APP_KEY (base64, 32 bytes). Throws if missing/weak. */
    public static function appKey(): string
    {
        $raw = self::get('APP_KEY', '');
        $decoded = base64_decode($raw, true);
        if ($raw === '' || $raw === 'REPLACE_WITH_GENERATED_BASE64_KEY' || $decoded === false || strlen($decoded) < 32) {
            throw new \RuntimeException(
                'APP_KEY is missing or invalid. Generate one: php -r "echo base64_encode(random_bytes(32));"'
            );
        }
        return $decoded;
    }

    /** Connection settings as a plain array for Database. */
    public static function database(): array
    {
        return [
            'host'    => self::get('DB_HOST', '127.0.0.1'),
            'port'    => self::get('DB_PORT', '3306'),
            'name'    => self::get('DB_NAME', 'bims'),
            'user'    => self::get('DB_USER', 'root'),
            'pass'    => self::get('DB_PASS', ''),
            'charset' => 'utf8mb4',
        ];
    }
}
