<?php
declare(strict_types=1);
/**
 * ResidentController — resident record read/write endpoints (Bims\Controllers).
 *
 * Every endpoint:
 *  - requires an authenticated staff session (AuthManager::currentStaff)
 *  - gates the operation on the permission in RBAC (doc 07: check at the
 *    write boundary, not just the controller edge)
 *  - validates all input through Validator before touching the DB
 *  - returns the doc-03 error shape.
 */

namespace Bims\Controllers;

use Bims\Core\Database;
use Bims\Core\Request;
use Bims\Core\Response;
use Bims\Models\AuditLog;
use Bims\Models\Resident;
use Bims\Security\AuthManager;
use Bims\Security\RBAC;
use Bims\Security\RateLimiter;
use Bims\Security\Validator;

final class ResidentController
{
    /** GET /api/residents — list (resident.view). */
    public function list(Request $req): never
    {
        $staff = $this->requirePerm('resident.view');
        $page = max(1, (int) $req->query('page', '1'));
        $perPage = min(200, max(1, (int) $req->query('per_page', '25')));

        $rows = Database::all(
            'SELECT resident_id, resident_ref, last_name, first_name, middle_name,
                    birth_date, house_no, street, mobile_number, email, created_at,
                    sex, civil_status, purok_code, record_status, verification_status,
                    revision
             FROM residents
             WHERE is_deleted = 0
             ORDER BY last_name, first_name
             LIMIT ? OFFSET ?',
            [$perPage, ($page - 1) * $perPage]
        );

        Response::ok([
            'data'    => $rows,
            'page'    => $page,
            'perPage' => $perPage,
        ]);
    }

    /** GET /api/residents/{id} (resident.view). */
    public function show(Request $req, array $params): never
    {
        $staff = $this->requirePerm('resident.view');
        $row = Resident::findById((int) $params['id']);
        if ($row === null) {
            // Neutral 404 — existence of a resident record is not disclosed.
            Response::notFound('Record not found.');
        }
        // Sensitive fields are returned ONLY when the view_sensitive grant is held.
        $includeSensitive = in_array('resident.view_sensitive', $staff['permissions'] ?? [], true);
        if ($includeSensitive) {
            $row['sensitive'] = Resident::readSensitive((int) $row['resident_id']);
            AuditLog::record([
                'action'      => 'resident.view_sensitive',
                'record_type' => 'resident',
                'record_id'   => (int) $row['resident_id'],
                'outcome'     => 'success',
                'ip_hash'     => RateLimiter::hashIp($req->clientIp()),
            ], (int) $staff['staff_id'], $staff['username']);
        }
        Response::ok($row);
    }

    /** POST /api/residents (resident.create). */
    public function store(Request $req): never
    {
        $staff = $this->requirePerm('resident.create');
        $body = $req->jsonBody();

        $v = (new Validator())
            ->field('last_name', $body['last_name'] ?? null)->required()->string(2, 80)
            ->field('first_name', $body['first_name'] ?? null)->required()->string(2, 80)
            ->field('middle_name', $body['middle_name'] ?? null)->string(0, 80)
            ->field('birth_date', $body['birth_date'] ?? null)->date()->pastDate()
            ->field('purok_code', $body['purok_code'] ?? null)->purok()
            ->field('mobile_number', $body['mobile_number'] ?? null)->mobile()
            ->field('email', $body['email'] ?? null)->email()
            ->field('sex', $body['sex'] ?? null)->inList(['male', 'female', 'other']);

        if ($v->fails()) {
            Response::unprocessable('One or more fields are invalid.', $v->errors());
        }

        $id = Resident::create($v->validated(), (int) $staff['staff_id']);
        Response::ok(['resident_id' => $id]);
    }

    /** PUT /api/residents/{id} (resident.update, optimistic lock). */
    public function update(Request $req, array $params): never
    {
        $staff = $this->requirePerm('resident.update');
        $body = $req->jsonBody();
        $expectRevision = (int) ($body['revision'] ?? 0);

        $v = (new Validator())
            ->field('purok_code', $body['purok_code'] ?? null)->purok()
            ->field('mobile_number', $body['mobile_number'] ?? null)->mobile()
            ->field('email', $body['email'] ?? null)->email()
            ->field('birth_date', $body['birth_date'] ?? null)->date()->pastDate();

        if ($v->fails()) {
            Response::unprocessable('One or more fields are invalid.', $v->errors());
        }

        try {
            $newRevision = Resident::update((int) $params['id'], $v->validated(), $expectRevision, (int) $staff['staff_id']);
        } catch (\RuntimeException $e) {
            $m = $e->getMessage();
            if (str_starts_with($m, 'NOT_FOUND')) {
                // Neutral 404 — existence of the record is not disclosed.
                Response::notFound('Record not found.');
            }
            if (str_starts_with($m, 'CONFLICT')) {
                Response::conflict(substr($m, strlen('CONFLICT: ')));
            }
            Response::serverError($e);
        }

        Response::ok(['revision' => $newRevision]);
    }

    /**
     * Require the permission; responds 401/403 itself and never returns.
     * @return array staff row (typed via never-returning helpers)
     */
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
                'action'    => 'access.denied',
                'decision'  => $permCode,
                'outcome'   => 'denied',
                'ip_hash'   => RateLimiter::hashIp($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'),
            ], (int) $staff['staff_id'], $staff['username']);
            Response::forbidden(substr($e->getMessage(), strlen('FORBIDDEN: ')));
        }
        return $staff;
    }
}
