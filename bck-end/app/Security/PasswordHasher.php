<?php
declare(strict_types=1);
/**
 * PasswordHasher — credential verifiers (Bims\Security).
 *
 * Argon2id when available (PHP 7.3+ build), bcrypt fallback — both are
 * salted, slow, and produced by password_hash(). Verification is timing-
 * safe and includes transparent rehash-on-login when parameters upgrade.
 */

namespace Bims\Security;

final class PasswordHasher
{
    private const ALGO = PASSWORD_ARGON2ID; // PHP falls back is not automatic; see make()

    public static function make(string $plain): string
    {
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        return password_hash($plain, $algo);
    }

    public static function verify(string $plain, string $hash): bool
    {
        $info = password_get_info($hash);
        if (($info['algo'] ?? null) === null || $info['algo'] === 0) {
            return false; // malformed/unknown verifier — never compare
        }
        return password_verify($plain, $hash);
    }

    /** True when the verifier should be upgraded (cost changed / wrong algo). */
    public static function needsRehash(string $hash): bool
    {
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        return password_needs_rehash($hash, $algo);
    }
}
