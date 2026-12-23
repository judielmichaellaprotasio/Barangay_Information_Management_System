<?php
declare(strict_types=1);
/**
 * Encryptor — authenticated encryption for sensitive-at-rest values
 * (Bims\Security).
 *
 * Uses Sodium (libsodium, bundled with PHP 7.2+) with XChaCha20-Poly1305
 * (crypto_secretbox). Key = APP_KEY from environment — the database alone
 * (a stolen dump, e.g. the future cloud snapshot) cannot decrypt fields
 * encrypted with this class without the server's key.
 *
 * Use for: sensitive identity values, internal evidence notes, anything
 * doc 07 marks as restricted. Do NOT use for passwords/PINs — those are
 * verifiers (PasswordHasher), never encrypted.
 */

namespace Bims\Security;

use Bims\Config\Config;
use RuntimeException;

final class Encryptor
{
    private static ?string $key = null;

    private static function key(): string
    {
        if (self::$key === null) {
            self::$key = Config::appKey(); // 32 raw bytes
        }
        return self::$key;
    }

    /** Encrypt → base64(nonce || ciphertext). */
    public static function encrypt(string $plain): string
    {
        $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        $cipher = sodium_crypto_secretbox($plain, $nonce, self::key());
        sodium_memzero($plain);
        return base64_encode($nonce . $cipher);
    }

    /** Decrypt base64(nonce || ciphertext); null when tampered/foreign key. */
    public static function decrypt(string $encoded): ?string
    {
        $raw = base64_decode($encoded, true);
        if ($raw === false || strlen($raw) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES) {
            return null;
        }
        $nonce = substr($raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        $cipher = substr($raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        $plain = sodium_crypto_secretbox_open($cipher, $nonce, self::key());
        if ($plain === false) {
            return null; // wrong key or modified payload — refuse, don't guess
        }
        return $plain;
    }

    /** Deterministic keyed hash for searching encrypted values (blind index). */
    public static function blindIndex(string $value): string
    {
        return bin2hex(hash_hmac('sha256', mb_strtolower(trim($value)), self::key(), true));
    }
}
