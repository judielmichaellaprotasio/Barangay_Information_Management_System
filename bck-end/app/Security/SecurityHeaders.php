<?php
declare(strict_types=1);
/**
 * SecurityHeaders — browser-facing hardening (Bims\Security).
 *
 * Sends CSP, frame/anti-sniffing/referrer headers on every API response.
 * The static frontend is served separately, so CSP here is API-appropriate.
 */

namespace Bims\Security;

final class SecurityHeaders
{
    public static function send(): void
    {
        // API cannot execute inline scripts; nothing legitimately needs them.
        header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; form-action 'none'");
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: no-referrer');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        header('Cache-Control: no-store, no-cache, must-revalidate, private');
        header('Pragma: no-cache');

        // HSTS only when the deployment is HTTPS (cloud phase / configured).
        if (\Bims\Config\Config::bool('SESSION_SECURE_COOKIES', false)) {
            header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
        }
    }
}
