<?php
declare(strict_types=1);

namespace Bims\Security;

use InvalidArgumentException;
use PDO;
use RuntimeException;

final class LoginRateLimiter
{
    public function __construct(
        private PDO $pdo,
        private string $fingerprintKey,
        private int $maxAttempts,
        private int $windowSeconds,
        private int $blockSeconds
    ) {
        if ($maxAttempts < 2 || $maxAttempts > 100) {
            throw new InvalidArgumentException('Login attempt limit must be between 2 and 100.');
        }
        if ($windowSeconds < 60 || $windowSeconds > 86400) {
            throw new InvalidArgumentException('Login rate-limit window is outside the allowed range.');
        }
        if ($blockSeconds < 60 || $blockSeconds > 86400) {
            throw new InvalidArgumentException('Login block duration is outside the allowed range.');
        }
        if (strlen($fingerprintKey) < 32) {
            throw new InvalidArgumentException('The rate-limit fingerprint key must be at least 32 bytes.');
        }
    }

    public function isBlocked(string $identifier, ?string $sourceIp): bool
    {
        $now = time();
        $select = $this->pdo->prepare(
            'SELECT window_started_at, attempt_count, blocked_until
             FROM login_rate_limits
             WHERE bucket_hash = :bucket_hash'
        );

        foreach ($this->bucketHashes($identifier, $sourceIp) as $bucketHash) {
            $select->execute(['bucket_hash' => $bucketHash]);
            $bucket = $select->fetch();
            if (!is_array($bucket)) {
                continue;
            }

            $windowStartedAt = (int) $bucket['window_started_at'];
            $blockedUntil = $bucket['blocked_until'] === null ? null : (int) $bucket['blocked_until'];
            if ($blockedUntil !== null && $blockedUntil > $now) {
                return true;
            }
            if ($now < $windowStartedAt || ($now - $windowStartedAt) >= $this->windowSeconds) {
                continue;
            }

            if ((int) $bucket['attempt_count'] >= $this->maxAttempts) {
                return true;
            }
        }

        return false;
    }

    public function recordFailure(string $identifier, ?string $sourceIp): bool
    {
        $now = time();
        $bucketHashes = $this->bucketHashes($identifier, $sourceIp);
        $limitReached = false;
        $cleanup = $this->pdo->prepare(
            'DELETE FROM login_rate_limits
             WHERE window_started_at < :oldest
               AND (blocked_until IS NULL OR blocked_until <= :now)
             LIMIT 100'
        );
        $cleanup->execute([
            'oldest' => $now - max($this->windowSeconds, $this->blockSeconds),
            'now' => $now,
        ]);

        $this->pdo->beginTransaction();
        foreach ($bucketHashes as $bucketHash) {
            $insert = $this->pdo->prepare(
                'INSERT IGNORE INTO login_rate_limits
                    (bucket_hash, window_started_at, attempt_count, blocked_until)
                 VALUES (:bucket_hash, :window_started_at, 0, NULL)'
            );
            $insert->execute([
                'bucket_hash' => $bucketHash,
                'window_started_at' => $now,
            ]);

            $select = $this->pdo->prepare(
                'SELECT window_started_at, attempt_count, blocked_until
                 FROM login_rate_limits
                 WHERE bucket_hash = :bucket_hash
                 FOR UPDATE'
            );
            $select->execute(['bucket_hash' => $bucketHash]);
            $bucket = $select->fetch();
            if (!is_array($bucket)) {
                throw new RuntimeException('Unable to read login rate-limit state.');
            }

            $windowStartedAt = (int) $bucket['window_started_at'];
            $attemptCount = (int) $bucket['attempt_count'];
            $blockedUntil = $bucket['blocked_until'] === null ? null : (int) $bucket['blocked_until'];
            if ($blockedUntil !== null && $blockedUntil > $now) {
                continue;
            }
            if ($now < $windowStartedAt || ($now - $windowStartedAt) >= $this->windowSeconds) {
                $windowStartedAt = $now;
                $attemptCount = 0;
            }

            $attemptCount++;
            $limitReached = $limitReached || $attemptCount >= $this->maxAttempts;
            $update = $this->pdo->prepare(
                'UPDATE login_rate_limits
                 SET window_started_at = :window_started_at,
                     attempt_count = :attempt_count,
                     blocked_until = :blocked_until
                 WHERE bucket_hash = :bucket_hash'
            );
            $update->execute([
                'window_started_at' => $windowStartedAt,
                'attempt_count' => $attemptCount,
                'blocked_until' => $attemptCount >= $this->maxAttempts ? $now + $this->blockSeconds : null,
                'bucket_hash' => $bucketHash,
            ]);
        }
        $this->pdo->commit();

        return $limitReached;
    }

    public function clearAccount(string $identifier): void
    {
        $normalizedIdentifier = strtolower(trim($identifier));
        if ($normalizedIdentifier === '') {
            return;
        }

        $delete = $this->pdo->prepare(
            'DELETE FROM login_rate_limits WHERE bucket_hash = :bucket_hash'
        );
        $delete->execute(['bucket_hash' => $this->hashBucket('account:' . $normalizedIdentifier)]);
    }

    private function bucketHashes(string $identifier, ?string $sourceIp): array
    {
        $bucketHashes = [$this->hashBucket('ip:' . ($sourceIp ?? 'unknown'))];
        $normalizedIdentifier = strtolower(trim($identifier));
        if ($normalizedIdentifier !== '') {
            $bucketHashes[] = $this->hashBucket('account:' . $normalizedIdentifier);
        }
        sort($bucketHashes, SORT_STRING);

        return $bucketHashes;
    }

    private function hashBucket(string $value): string
    {
        return hash_hmac('sha256', $value, $this->fingerprintKey);
    }
}
