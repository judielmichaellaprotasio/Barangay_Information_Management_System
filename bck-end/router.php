<?php
declare(strict_types=1);
/**
 * router.php — PHP built-in dev server router (BIMS demo).
 *
 * Serves BOTH the API and the real frontend from one origin:
 *   - Existing files under public/ (the app/ frontend, console.html,
 *     static assets) are served directly by returning false.
 *   - Everything else (/api/*, /public/api/*) goes to index.php,
 *     the front controller.
 *
 * Production (Apache/XAMPP vhost): do NOT use this file — point the
 * document root at public/ and let public/.htaccess route requests.
 * This router exists only for `php -S` on the demo machine.
 *
 * Start: C:\xampp\php\php.exe -S 127.0.0.1:8080 -t public router.php
 * (run from the bck-end/ directory)
 */

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

// Strip the /public prefix the front controller also tolerates.
$rel = preg_replace('#^/public(?=/|$)#', '', $path);

// Existing static file (relative to the -t docroot)? Serve directly.
if ($rel !== '/' && $rel !== '') {
    $file = __DIR__ . '/public' . str_replace(['\\', "\0"], ['/', ''], $rel);
    if (is_file($file)) {
        return false; // built-in server handles it (correct MIME types)
    }
}

// Anything else — API routes, '/', unknown paths — hits the front controller.
require __DIR__ . '/public/index.php';
