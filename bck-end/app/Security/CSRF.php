<?php
declare(strict_types=1);
/**
 * CSRF — synchronizer-token defense (Bims\Security).
 *
 * Token is issued once per session; state-changing requests must present
 * it in X-CSRF-Token header or csrf_token body field. Comparison uses
 * hash_equals (timing-safe).
 */

namespace Bims\Security;

final class CSRF
{
    private const KEY = '_csrf_token';

    public static function token(): string
    {
        $token = SessionManager::get(self::KEY);
        if (!is_string($token) || $token === '') {
            $token = bin2hex(random_bytes(32));
            SessionManager::set(self::KEY, $token);
        }
        return $token;
    }

    /** True when the supplied token matches the session token. */
    public static function validate(?string $supplied): bool
    {
        $token = SessionManager::get(self::KEY);
        if (!is_string($token) || $token === '' || !is_string($supplied) || $supplied === '') {
            return false;
        }
        return hash_equals($token, $supplied);
    }

    /** Enforce on unsafe methods; JSON responses only. */
    public static function enforce(\Bims\Core\Request $request): void
    {
        if (in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true)) {
            return;
        }
        if (!self::validate($request->csrfToken())) {
            \Bims\Core\Response::forbidden('CSRF token missing or invalid.');
        }
    }
}
