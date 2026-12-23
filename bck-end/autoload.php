<?php
/**
 * BIMS autoload — PSR-4-lite for the Bims\ namespace tree.
 *
 *   Bims\Core\*        -> app/Core/
 *   Bims\Security\*    -> app/Security/
 *   Bims\Models\*      -> app/Models/
 *   Bims\Controllers\* -> app/Controllers/
 *   Bims\Health\*      -> app/Health/
 *   Bims\Config\*      -> config/
 *
 * No Composer dependency: XAMPP demo and bare cloud LAMP hosts both work.
 */

spl_autoload_register(static function (string $class): void {
    $prefix = 'Bims\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $rel = substr($class, strlen($prefix));
    $parts = explode('\\', $rel);
    $sub = array_shift($parts);
    $base = $sub === 'Config' ? 'config' : 'app' . DIRECTORY_SEPARATOR . $sub;
    $file = __DIR__ . DIRECTORY_SEPARATOR . $base . DIRECTORY_SEPARATOR . implode(DIRECTORY_SEPARATOR, $parts) . '.php';
    if (is_file($file)) {
        require $file;
    }
});
