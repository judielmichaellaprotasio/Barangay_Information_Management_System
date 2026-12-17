<?php
declare(strict_types=1);

namespace Bims\Logging;

use InvalidArgumentException;
use PDO;

final class SecurityEventLogger
{
    public function __construct(
        private PDO $pdo,
        private string $fingerprintKey
    ) {
        if (strlen($fingerprintKey) < 32) {
            throw new InvalidArgumentException('The security-log fingerprint key must be at least 32 bytes.');
        }
    }

    public function record(
        string $eventType,
        string $outcome,
        ?int $actorStaffId = null,
        ?string $subject = null,
        array $metadata = []
    ): void {
        if (!preg_match('/^[a-z0-9._-]{3,80}$/', $eventType)) {
            throw new InvalidArgumentException('Invalid security event type.');
        }
        if (!preg_match('/^[a-z0-9_-]{2,32}$/', $outcome)) {
            throw new InvalidArgumentException('Invalid security event outcome.');
        }

        $metadataJson = json_encode($metadata, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
        if (strlen($metadataJson) > 2048) {
            throw new InvalidArgumentException('Security event metadata is too large.');
        }

        $subjectFingerprint = $subject === null
            ? null
            : hash_hmac('sha256', strtolower(trim($subject)), $this->fingerprintKey);
        $sourceIp = $_SERVER['REMOTE_ADDR'] ?? null;
        if (!is_string($sourceIp) || filter_var($sourceIp, FILTER_VALIDATE_IP) === false) {
            $sourceIp = null;
        }

        $userAgent = $_SERVER['HTTP_USER_AGENT'] ?? '';
        $userAgent = is_string($userAgent)
            ? substr(preg_replace('/[^\x20-\x7E]/', '?', $userAgent) ?? '', 0, 512)
            : '';

        $statement = $this->pdo->prepare(
            'INSERT INTO security_events
                (event_type, outcome, actor_staff_id, subject_fingerprint, source_ip, user_agent, metadata)
             VALUES
                (:event_type, :outcome, :actor_staff_id, :subject_fingerprint, :source_ip, :user_agent, :metadata)'
        );
        $statement->execute([
            'event_type' => $eventType,
            'outcome' => $outcome,
            'actor_staff_id' => $actorStaffId,
            'subject_fingerprint' => $subjectFingerprint,
            'source_ip' => $sourceIp,
            'user_agent' => $userAgent,
            'metadata' => $metadataJson,
        ]);
    }
}
