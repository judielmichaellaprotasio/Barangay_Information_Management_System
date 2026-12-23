<?php
declare(strict_types=1);
/**
 * DocumentRequestController — barangay document request lifecycle
 * (Bims\Controllers).
 *
 * Staff endpoints (auth + RBAC + CSRF):
 *  POST /api/documents/requests       document.request.view   (create)
 *  GET  /api/documents/requests/{id}  document.request.view   (view)
 *  POST /api/documents/requests/{id}/transition  document.approve
 *  POST /api/documents/requests/{id}/issue        document.issue
 *
 * Public endpoints (no staff auth; rate-limited per ref+IP):
 *  GET /api/public/requests/{ref}     status + type, no PII beyond name
 *
 * Gates (payment, approval, credential, evidence) are re-checked at the
 * point of issue inside a transaction — see DocumentRequest::issue().
 */

namespace Bims\Controllers;

use Bims\Core\Database;
use Bims\Core\Request;
use Bims\Core\Response;
use Bims\Models\AuditLog;
use Bims\Models\DocumentRequest;
use Bims\Security\AuthManager;
use Bims\Security\RBAC;
use Bims\Security\RateLimiter;
use Bims\Security\PasswordHasher;
use Bims\Security\Validator;

final class DocumentRequestController
{
    /** POST /api/public/documents/requests — public document intake. */
    public function publicCreate(Request $req): never
    {
        $body = $req->jsonBody();
        $v = (new Validator())
            ->field('type_code', $body['type_code'] ?? null)->required()->string(2, 40)
            ->field('applicant_name', $body['applicant_name'] ?? null)->required()->string(2, 160)
            ->field('applicant_contact', $body['applicant_contact'] ?? null)->string(0, 120)
            ->field('purpose', $body['purpose'] ?? null)->string(0, 200)
            ->field('copies', $body['copies'] ?? 1)->int(1, 25);

        if ($v->fails()) {
            Response::unprocessable('One or more fields are invalid.', $v->errors());
        }

        $clean = $v->validated();
        $type = Database::one(
            'SELECT doc_type_id FROM document_types WHERE type_code = ? AND is_active = 1 LIMIT 1',
            [$clean['type_code']]
        );
        if ($type === null) {
            Response::unprocessable('Unknown or inactive document type.', ['fields' => ['type_code' => 'must be an active document type']]);
        }

        $id = DocumentRequest::create(
            [
                'doc_type_id' => (int) $type['doc_type_id'],
                'applicant_name' => $clean['applicant_name'],
                'applicant_contact' => $clean['applicant_contact'] ?? null,
                'purpose' => $clean['purpose'] ?? null,
                'copies' => $clean['copies'] ?? 1,
            ],
            null,
            null,
            'public:anonymous'
        );
        $privatePin = DocumentRequest::createCredential($id);
        $row = Database::one(
            'SELECT request_id, request_ref FROM document_requests WHERE request_id = ? LIMIT 1',
            [$id]
        );
        Response::ok([
            'request_id' => $id,
            'request_ref' => $row['request_ref'] ?? null,
            'private_pin' => $privatePin,
        ]);
    }

    /** POST /api/documents/requests — open a document request. */
    public function create(Request $req): never
    {
        $staff = $this->requirePerm('document.request.view');
        $body = $req->jsonBody();

        $typeCode = trim((string) ($body['type_code'] ?? ''));
        $v = (new Validator())
            ->field('applicant_name', $body['applicant_name'] ?? null)->required()->string(2, 160)
            ->field('applicant_contact', $body['applicant_contact'] ?? null)->string(0, 120)
            ->field('purpose', $body['purpose'] ?? null)->string(0, 200)
            ->field('copies', $body['copies'] ?? 1)->int(1, 25);

        if ($v->fails()) {
            Response::unprocessable('One or more fields are invalid.', $v->errors());
        }

        if ($typeCode !== '') {
            $type = Database::one(
                'SELECT doc_type_id FROM document_types WHERE type_code = ? AND is_active = 1 LIMIT 1',
                [$typeCode]
            );
        } else {
            $docTypeId = (int) ($body['doc_type_id'] ?? 0);
            if ($docTypeId < 1) {
                Response::unprocessable('Unknown or inactive document type.', ['fields' => ['doc_type_id' => 'must be an active document type']]);
            }
            $type = Database::one(
                'SELECT doc_type_id FROM document_types WHERE doc_type_id = ? AND is_active = 1 LIMIT 1',
                [$docTypeId]
            );
        }
        if ($type === null) {
            Response::unprocessable('Unknown or inactive document type.', ['fields' => ['doc_type_id' => 'must be an active document type']]);
        }

        $residentId = null;
        if (!empty($body['applicant_resident_id'])) {
            $residentId = (int) $body['applicant_resident_id'];
        }

        $clean = $v->validated();
        $clean['doc_type_id'] = (int) $type['doc_type_id'];
        $id = DocumentRequest::create($clean, $residentId, (int) $staff['staff_id']);
        Response::ok(['request_id' => $id]);
    }

    /** GET /api/documents/requests/{id} — staff view. */
    public function show(Request $req, array $params): never
    {
        $staff = $this->requirePerm('document.request.view');
        $id = (int) ($params['id'] ?? 0);
        $row = Database::one('SELECT * FROM document_requests WHERE request_id = ? LIMIT 1', [$id]);
        if ($row === null) {
            Response::notFound('Record not found.');
        }
        [$ok, $open] = DocumentRequest::releaseGates($id);
        $row['release_gates'] = ['satisfied' => $ok, 'open' => $open];
        Response::ok($row);
    }

    /**
     * POST /api/documents/requests/{id}/transition
     * Body: { to_status, reason, revision } — optimistic lock required.
     */
    public function transition(Request $req, array $params): never
    {
        $staff = $this->requirePerm('document.approve');
        $body = $req->jsonBody();
        $to = (string) ($body['to_status'] ?? '');
        if (!in_array($to, DocumentRequest::STATUS, true)) {
            Response::unprocessable('Unknown status value.', ['fields' => ['to_status' => 'invalid']]);
        }

        try {
            $newRevision = DocumentRequest::transition(
                (int) $params['id'],
                $to,
                (string) ($body['reason'] ?? ''),
                (int) $staff['staff_id'],
                (int) ($body['revision'] ?? 0)
            );
        } catch (\RuntimeException $e) {
            $m = $e->getMessage();
            if (str_starts_with($m, 'NOT_FOUND')) {
                Response::notFound('Record not found.');
            }
            if (str_starts_with($m, 'CONFLICT')) {
                Response::conflict(substr($m, strlen('CONFLICT: ')));
            }
            if (str_starts_with($m, 'VALIDATION')) {
                Response::unprocessable(substr($m, strlen('VALIDATION: ')));
            }
            Response::serverError($e);
        }

        Response::ok(['status' => $to, 'revision' => $newRevision]);
    }

    /** POST /api/documents/requests/{id}/issue — assign control number. */
    public function issue(Request $req, array $params): never
    {
        $staff = $this->requirePerm('document.issue');
        $body = $req->jsonBody();
        $expectRevision = (int) ($body['revision'] ?? 0);

        try {
            $controlNo = DocumentRequest::issue((int) $params['id'], (int) $staff['staff_id'], $expectRevision);
        } catch (\RuntimeException $e) {
            $m = $e->getMessage();
            if (str_starts_with($m, 'GATES_OPEN:')) {
                $gates = explode(',', substr($m, strlen('GATES_OPEN:')));
                Response::conflict('Release gates are not satisfied.', ['fields' => ['gates' => $gates]]);
            }
            if (str_starts_with($m, 'NOT_FOUND')) {
                Response::notFound('Record not found.');
            }
            if (str_starts_with($m, 'CONFLICT')) {
                Response::conflict('Request was updated by another user; reload and retry.');
            }
            Response::serverError($e);
        }

        Response::ok(['control_number' => $controlNo]);
    }

    /**
     * GET /api/public/requests/{ref} — applicant status lookup.
     * No staff session. Rate-limited per (ref, IP); only safe fields are
     * returned — never contacts, addresses or credential details.
     */
    public function publicStatus(Request $req, array $params): never
    {
        $ref = strtoupper(trim((string) ($params['ref'] ?? '')));
        if (!preg_match('/^[0-9A-F]{24}$/', $ref)) {
            Response::notFound('Not found.');
        }

        $ip = $req->clientIp();
        $blockedFor = RateLimiter::accessBlocked($ref, $ip);
        if ($blockedFor > 0) {
            RateLimiter::recordAccess($ref, $ip, false);
            Response::tooManyAttempts($blockedFor);
        }

        $row = DocumentRequest::findByRef($ref);
        $found = $row !== null;
        if (!$found) {
            RateLimiter::recordAccess($ref, $ip, false);
            // Uniform 404: unknown ref and rate-limit state indistinguishable
            // to the caller.
            Response::notFound('Not found.');
        }

        RateLimiter::recordAccess($ref, $ip, true);
        AuditLog::record([
            'action'      => 'document.request.public_lookup',
            'record_type' => 'document_request',
            'record_id'   => (int) $row['request_id'],
            'request_ref' => $ref,
            'outcome'     => 'success',
            'ip_hash'     => RateLimiter::hashIp($ip),
        ], null, 'public:anonymous');

        $type = Database::one(
            'SELECT type_name FROM document_types WHERE doc_type_id = ? LIMIT 1',
            [(int) $row['doc_type_id']]
        );

        Response::ok([
            'request_ref'    => $row['request_ref'],
            'type'           => $type['type_name'] ?? null,
            'status'         => $row['status'],
            'control_number' => $row['control_number'], // null until issued
            'updated_at'     => $row['updated_at'],
        ]);
    }

    /** POST /api/public/requests/{ref}/verify — verify private tracking PIN. */
    public function publicVerify(Request $req, array $params): never
    {
        $ref = strtoupper(trim((string) ($params['ref'] ?? '')));
        $pin = (string) ($req->jsonBody()['pin'] ?? '');
        if (!preg_match('/^[0-9A-F]{24}$/', $ref) || !preg_match('/^\d{6}$/', $pin)) {
            Response::unauthorized('Private access denied.');
        }
        $ip = $req->clientIp();
        $blockedFor = RateLimiter::accessBlocked($ref, $ip);
        if ($blockedFor > 0) {
            RateLimiter::recordAccess($ref, $ip, false);
            Response::tooManyAttempts($blockedFor);
        }
        $row = Database::one(
            'SELECT dr.request_id, dr.status, dr.control_number, dr.updated_at,
                    dt.type_name, rc.pin_verifier
               FROM document_requests dr
               JOIN document_types dt ON dt.doc_type_id = dr.doc_type_id
               JOIN request_credentials rc ON rc.request_id = dr.request_id
              WHERE dr.request_ref = ? AND rc.revoked_at IS NULL
                AND rc.expires_at > NOW()
              ORDER BY rc.credential_version DESC LIMIT 1',
            [$ref]
        );
        if ($row === null || !PasswordHasher::verify($pin, (string) $row['pin_verifier'])) {
            RateLimiter::recordAccess($ref, $ip, false);
            Response::unauthorized('Private access denied.');
        }
        RateLimiter::recordAccess($ref, $ip, true);
        AuditLog::record([
            'action' => 'document.request.private_lookup',
            'record_type' => 'document_request',
            'record_id' => (int) $row['request_id'],
            'request_ref' => $ref,
            'outcome' => 'success',
            'ip_hash' => RateLimiter::hashIp($ip),
        ], null, 'public:anonymous');
        Response::ok([
            'request_ref' => $ref,
            'type' => $row['type_name'],
            'status' => $row['status'],
            'control_number' => $row['control_number'],
            'updated_at' => $row['updated_at'],
        ]);
    }

    private function requirePerm(string $permCode): array
    {
        $staff = AuthManager::currentStaff();
        if ($staff === null) {
            Response::unauthorized('Not authenticated.');
        }
        try {
            RBAC::require($staff, $permCode);
        } catch (\RuntimeException $e) {
            AuditLog::record([
                'action'   => 'access.denied',
                'decision' => $permCode,
                'outcome'  => 'denied',
            ], (int) $staff['staff_id'], $staff['username']);
            Response::forbidden(substr($e->getMessage(), strlen('FORBIDDEN: ')));
        }
        return $staff;
    }
}
