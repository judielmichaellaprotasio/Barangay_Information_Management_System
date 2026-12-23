<?php
declare(strict_types=1);
/**
 * AuditLog — tamper-evident, hash-chained audit writer (Bims\Models).
 *
 * Each row stores prev_hash (previous row's row_hash) and its own
 * row_hash = SHA256(prev_hash || canonical_payload). Any later edit or
 * deletion of a past row breaks the chain; verifyChain() detects it.
 * The chain is append-only: audit_log has no UPDATE/DELETE surface in
 * the application; corrections are written as new rows (decision='reversal').
 *
 * Canonical payload ordering is fixed (see chainSegment()) so the hash
 * is reproducible. verify() is exposed for the CLI script
 * scripts/verify_audit_chain.php and for `audit.view_detail` holders.
 */

namespace Bims\Models;

use Bims\Core\Database;

final class AuditLog
{
    private const GENESIS = 'GENESIS';

    /**
     * Append one audit event. Must be called on the session that performed
     * the action (actor_staff_id null + actor_label for public actors).
     *
     * @param array{
     *   action:string, record_type?:string, record_id?:int|string|null,
     *   scope?:string|null, decision?:string|null, reason?:string|null,
     *   change_detail?:array|null, request_ref?:string|null,
     *   outcome?:string, ip_hash?:string|null
     * } $event
     * @param int|null $actorStaffId
     * @param string|null $actorLabel e.g. 'public:anonymous'
     */
    public static function record(
        array $event,
        ?int $actorStaffId = null,
        ?string $actorLabel = null,
    ): void {
        $prevHash = self::lastRowHash();
        $rowHash  = self::chainSegment($prevHash, $event);

        Database::insert(
            'INSERT INTO audit_log
               (actor_staff_id, actor_label, action, record_type, record_id,
                scope, decision, change_detail, request_ref, outcome,
                ip_hash, prev_hash, row_hash)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $actorStaffId,
                $actorLabel,
                $event['action'],
                $event['record_type'] ?? null,
                isset($event['record_id']) && $event['record_id'] !== null
                    ? (string) $event['record_id'] : null,
                $event['scope'] ?? null,
                $event['decision'] ?? null,
                isset($event['change_detail']) && $event['change_detail'] !== null
                    ? json_encode($event['change_detail'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
                    : null,
                $event['request_ref'] ?? null,
                $event['outcome'] ?? 'success',
                $event['ip_hash'] ?? null,
                $prevHash === self::GENESIS ? null : $prevHash,
                $rowHash,
            ]
        );
    }

    /** row_hash of the newest audit row; GENESIS when the table is empty. */
    private static function lastRowHash(): string
    {
        $row = Database::one(
            'SELECT row_hash FROM audit_log ORDER BY audit_id DESC LIMIT 1'
        );
        return $row['row_hash'] ?? self::GENESIS;
    }

    /** Deterministic hash input — field order is part of the chain spec. */
    private static function chainSegment(string $prevHash, array $event): string
    {
        $payload = [
            'prev'     => $prevHash,
            'action'   => $event['action'],
            'rtype'    => $event['record_type'] ?? '',
            'rid'      => isset($event['record_id']) && $event['record_id'] !== null ? (string) $event['record_id'] : '',
            'scope'    => $event['scope'] ?? '',
            'decision' => $event['decision'] ?? '',
            'detail'   => isset($event['change_detail']) && $event['change_detail'] !== null
                ? self::canonicalJson($event['change_detail'])
                : '',
            'ref'      => $event['request_ref'] ?? '',
            'outcome'  => $event['outcome'] ?? 'success',
            'ip'       => $event['ip_hash'] ?? '',
        ];
        return hash('sha256', json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    }

    /**
     * Deterministic JSON for hashing: keys sorted recursively, no whitespace,
     * escaped. Keeps row_hash reproducible regardless of array key order.
     */
    private static function canonicalJson(array $data): string
    {
        self::ksortRecursive($data);
        return json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    private static function ksortRecursive(array &$a): void
    {
        ksort($a);
        foreach ($a as &$v) {
            if (is_array($v)) {
                self::ksortRecursive($v);
            }
        }
    }

    /**
     * Verify the whole chain from the start.
     * @return array{ok:bool, checked:int, brokenAt?:int}
     */
    public static function verify(): array
    {
        $rows = Database::all(
            'SELECT audit_id, prev_hash, row_hash, action, record_type, record_id,
                    scope, decision, change_detail, request_ref, outcome, ip_hash
             FROM audit_log ORDER BY audit_id ASC'
        );

        $prev = self::GENESIS;
        $i = 0;
        foreach ($rows as $r) {
            $i++;
            $recomputed = self::chainSegment(
                $prev,
                [
                    'action'      => $r['action'],
                    'record_type' => $r['record_type'],
                    'record_id'   => $r['record_id'],
                    'scope'       => $r['scope'],
                    'decision'    => $r['decision'],
                    'change_detail' => $r['change_detail'] !== null
                        ? (json_decode($r['change_detail'], true) ?? [])
                        : null,
                    'request_ref' => $r['request_ref'],
                    'outcome'     => $r['outcome'],
                    'ip_hash'     => $r['ip_hash'],
                ]
            );
            $expectedPrev = $prev === self::GENESIS ? null : $prev;
            if (!hash_equals((string) $expectedPrev, (string) ($r['prev_hash'] ?? ''))) {
                return ['ok' => false, 'checked' => $i, 'brokenAt' => (int) $r['audit_id']];
            }
            if (!hash_equals($recomputed, (string) $r['row_hash'])) {
                return ['ok' => false, 'checked' => $i, 'brokenAt' => (int) $r['audit_id']];
            }
            $prev = (string) $r['row_hash'];
        }
        return ['ok' => true, 'checked' => $i];
    }
}
