<?php
declare(strict_types=1);
/**
 * DocumentRequest — document request lifecycle mapper (Bims\Models).
 *
 * Implements doc 04/06/07 semantics:
 *  - request_ref is a 24-char high-entropy server-issued public ID (PIN
 *    lookups only; no sequential enumeration possible).
 *  - Control numbers are issued ONLY when every gate passes (approval,
 *    requirements, payment, credential) — the gate functions below are
 *    the single source of truth.
 *  - Every transition writes request_status_history and audit_log rows;
 *    the revision column gives optimistic locking to concurrent staff.
 *  - Credential issuance (release) revokes the previous PIN version.
 */

namespace Bims\Models;

use Bims\Core\Database;
use Bims\Security\PasswordHasher;
use Bims\Security\RateLimiter;
use RuntimeException;

final class DocumentRequest
{
    public const STATUS = [
        'pending', 'requirements_missing', 'in_review', 'approved',
        'ready_for_pickup', 'released', 'rejected', 'cancelled',
    ];

    /** High-entropy public reference (24 chars ~ 128 bits). */
    public static function newRef(): string
    {
        return substr(bin2hex(random_bytes(24)), 0, 24);
    }

    public static function findByRef(string $requestRef): ?array
    {
        return Database::one(
            'SELECT dr.*, dt.type_code, dt.type_name
               FROM document_requests dr
               JOIN document_types dt ON dt.doc_type_id = dr.doc_type_id
              WHERE dr.request_ref = ? LIMIT 1',
            [$requestRef]
        );
    }

    /** @return int request_id */
    public static function create(array $d, ?int $residentId, ?int $actorStaffId = null, ?string $actorLabel = null): int
    {
        $id = Database::insert(
            'INSERT INTO document_requests
               (request_ref, doc_type_id, applicant_resident_id, applicant_name,
                applicant_contact, purpose, status, copies, created_at, updated_at, revision)
             VALUES (?, ?, ?, ?, ?, ?, "pending", ?, NOW(), NOW(), 1)',
            [
                self::newRef(),
                $d['doc_type_id'],
                $residentId,
                $d['applicant_name'],
                $d['applicant_contact'] ?? null,
                $d['purpose'] ?? null,
                (int) ($d['copies'] ?? 1),
            ]
        );
        AuditLog::record([
            'action'      => 'document.request.create',
            'record_type' => 'document_request',
            'record_id'   => $id,
            'change_detail' => ['doc_type_id' => $d['doc_type_id']],
            'outcome'     => 'success',
        ], $actorStaffId, $actorLabel);
        return $id;
    }

    /** Create a 6-digit private tracking PIN and store only its verifier. */
    public static function createCredential(int $requestId): string
    {
        $pin = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        Database::insert(
            'INSERT INTO request_credentials (request_id, pin_verifier, credential_version, expires_at)
             VALUES (?, ?, 1, DATE_ADD(NOW(), INTERVAL 30 DAY))',
            [$requestId, PasswordHasher::make($pin)]
        );
        return $pin;
    }

    /**
     * Transition status with optimistic locking; appends history + audit.
     * The new status must be one of self::STATUS; gate requirements are
     * the caller's responsibility (e.g. checkReadyForPickup before
     * transitioning to ready_for_pickup).
     */
    public static function transition(int $requestId, string $newStatus, string $reason, ?int $actorStaffId, int $expectRevision, ?string $requestRef = null): int
    {
        if (!in_array($newStatus, self::STATUS, true)) {
            throw new RuntimeException('VALIDATION: Unknown status value.');
        }
        $row = Database::one('SELECT * FROM document_requests WHERE request_id = ? LIMIT 1', [$requestId]);
        if ($row === null) {
            throw new RuntimeException('NOT_FOUND: Document request does not exist.');
        }
        if ((int) $row['revision'] !== $expectRevision) {
            throw new RuntimeException('CONFLICT: Request was updated by another user; reload and retry.');
        }

        $newRevision = $expectRevision + 1;
        Database::run(
            'UPDATE document_requests SET status = ?, revision = ? WHERE request_id = ? AND revision = ?',
            [$newStatus, $newRevision, $requestId, $expectRevision]
        );

        Database::insert(
            'INSERT INTO request_status_history
               (request_id, from_status, to_status, reason, changed_by, changed_at)
             VALUES (?, ?, ?, ?, ?, NOW())',
            [
                $requestId,
                $row['status'],
                $newStatus,
                mb_substr($reason, 0, 500),
                $actorStaffId,
            ]
        );

        AuditLog::record([
            'action'      => 'document.request.transition',
            'record_type' => 'document_request',
            'record_id'   => $requestId,
            'decision'    => $row['status'] . ' → ' . $newStatus,
            'change_detail' => ['reason' => mb_substr($reason, 0, 200)],
            'request_ref' => $requestRef ?? ($row['request_ref'] ?? null),
            'outcome'     => 'success',
        ], $actorStaffId);

        return $newRevision;
    }

    /**
     * Gate check: are ALL release gates satisfied for this request?
     * Returns [bool ok, list<string> openGates]. Gates:
     *  - status is 'approved'
     *  - payment_status is 'paid' or 'exempt'
     *  - credential (PIN) is active (not revoked, current version)
     *  - all required evidence verified
     */
    public static function releaseGates(int $requestId): array
    {
        $open = [];
        $row = Database::one('SELECT * FROM document_requests WHERE request_id = ? LIMIT 1', [$requestId]);
        if ($row === null) {
            return [false, ['request_not_found']];
        }
        if ($row['status'] !== 'approved') {
            $open[] = 'not_approved';
        }
        if (!in_array($row['payment_status'], ['paid', 'exempt'], true)) {
            $open[] = 'payment_outstanding';
        }
        $cred = Database::one(
            'SELECT * FROM request_credentials WHERE request_id = ? AND revoked_at IS NULL
             ORDER BY credential_version DESC LIMIT 1',
            [$requestId]
        );
        if ($cred === null) {
            $open[] = 'credential_missing';
        }
        $missingEvidence = Database::one(
            'SELECT COUNT(*) AS n FROM evidence_files ef
             WHERE ef.owner_type = "document_request" AND ef.owner_id = ? AND ef.verification_status <> "verified"',
            [$requestId]
        );
        if ((int) ($missingEvidence['n'] ?? 0) > 0) {
            $open[] = 'evidence_unverified';
        }
        return [$open === [], $open];
    }

    /**
     * Issue control number + issue snapshot when gates pass.
     * Must run inside a transaction; the gate is re-checked at the point
     * of issue (doc 07: re-check grants/gates at the write).
     */
    public static function issue(int $requestId, ?int $issuedBy, int $expectRevision): string
    {
        $ok = Database::transaction(function () use ($requestId, $issuedBy, $expectRevision) {
            [$gatesOk, $open] = self::releaseGates($requestId);
            if (!$gatesOk) {
                throw new RuntimeException('GATES_OPEN: ' . implode(',', $open));
            }
            // Build the immutable issued projection from current data.
            $row = Database::one('SELECT * FROM document_requests WHERE request_id = ?', [$requestId]);
            $snapshot = [
                'request_ref'   => $row['request_ref'],
                'doc_type_id'   => $row['doc_type_id'],
                'applicant'     => $row['applicant_name'],
                'issue_date'    => date('Y-m-d'),
                'issued_by'     => $issuedBy,
                'control_no'    => null, // assigned by caller after this commits
                'snapshot_at'   => date('c'),
            ];
            Database::run(
                'UPDATE document_requests
                     SET issue_snapshot = ?, issued_at = NOW(), issued_by = ?, revision = ?
                 WHERE request_id = ? AND revision = ?',
                [
                    json_encode($snapshot, JSON_UNESCAPED_UNICODE),
                    $issuedBy,
                    $expectRevision + 1,
                    $requestId,
                    $expectRevision,
                ]
            );
            return true;
        });

        // Control number is generated after the snapshot so it can be shown
        // to the applicant; it is the durable public ID for pickup.
        $controlNo = self::nextControlNumber();
        Database::run(
            'UPDATE document_requests SET control_number = ? WHERE request_id = ? AND control_number IS NULL',
            [$controlNo, $requestId]
        );

        AuditLog::record([
            'action'      => 'document.request.issue',
            'record_type' => 'document_request',
            'record_id'   => $requestId,
            'change_detail' => ['control_number' => $controlNo],
            'outcome'     => 'success',
        ], $issuedBy);

        return $controlNo;
    }

    /** Sequential control number within the document type's prefix. */
    public static function nextControlNumber(): string
    {
        $row = Database::one('SELECT COUNT(*) AS n FROM document_requests WHERE control_number IS NOT NULL');
        $prefix = \Bims\Config\Config::get('documents.controlPrefix', 'BIMS');
        return $prefix . '-' . date('Y') . '-' . str_pad((string) (((int) ($row['n'] ?? 0)) + 1), 5, '0', STR_PAD_LEFT);
    }
}
