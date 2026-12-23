<?php
declare(strict_types=1);
/**
 * Resident — resident records data mapper (Bims\Models).
 *
 * Implements doc 02/03 semantics:
 *  - resident_ref is a permanent public ID (RES-######) — records are
 *    never renumbered; deletes are soft (is_deleted).
 *  - birth_date may be NULL (unknown age is allowed, doc 07).
 *  - Sensitive values never live in residents — they are written to
 *    residents_sensitive and only joined by holders of
 *    resident.view_sensitive / resident.view_health.
 *  - Optimistic locking via revision: updates must carry the revision
 *    they read; a mismatch is a 409, never a silent overwrite.
 */

namespace Bims\Models;

use Bims\Core\Database;
use RuntimeException;

final class Resident
{
    /** Next public ref, e.g. RES-000123. */
    public static function nextRef(): string
    {
        $row = Database::one('SELECT COUNT(*) AS n FROM residents');
        return 'RES-' . str_pad((string) (((int) ($row['n'] ?? 0)) + 1), 6, '0', STR_PAD_LEFT);
    }

    /** @return array|null row without verifier fields */
    public static function findById(int $residentId): ?array
    {
        return Database::one(
            'SELECT * FROM residents WHERE resident_id = ? AND is_deleted = 0 LIMIT 1',
            [$residentId]
        );
    }

    public static function findByRef(string $residentRef): ?array
    {
        $row = Database::one(
            'SELECT * FROM residents WHERE resident_ref = ? AND is_deleted = 0 LIMIT 1',
            [$residentRef]
        );
        return $row;
    }

    /**
     * Create a resident record (resident.create).
     * @param array $d validated fields from Validator::validated()
     * @return int resident_id
     */
    public static function create(array $d, ?int $createdBy = null): int
    {
        $ref = self::nextRef();
        $id = Database::insert(
            'INSERT INTO residents
               (resident_ref, last_name, first_name, middle_name, name_suffix, alias_name,
                birth_date, birth_place, sex, civil_status, citizenship,
                house_no, street, sitio, purok_code, mobile_number, email,
                verification_status, record_status, revision, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                     ?, ?, ?, ?, ?, ?,
                     ?, ?, 1, ?)',
            [
                $ref,
                $d['last_name'],
                $d['first_name'],
                $d['middle_name'] ?? null,
                $d['name_suffix'] ?? null,
                $d['alias_name'] ?? null,
                $d['birth_date'] ?? null,
                $d['birth_place'] ?? null,
                $d['sex'] ?? null,
                $d['civil_status'] ?? null,
                $d['citizenship'] ?? 'Filipino',
                $d['house_no'] ?? null,
                $d['street'] ?? null,
                $d['sitio'] ?? null,
                $d['purok_code'] ?? null,
                $d['mobile_number'] ?? null,
                $d['email'] ?? null,
                'unverified',
                'active',
                $createdBy,
            ]
        );
        AuditLog::record([
            'action'      => 'resident.create',
            'record_type' => 'resident',
            'record_id'   => $id,
            'change_detail' => ['ref' => $ref],
            'outcome'     => 'success',
        ], $createdBy);
        return $id;
    }

    /**
     * Optimistic-lock update (resident.update).
     * @param array $d fields to change
     * @param int   $expectRevision the revision the caller read
     * @throws RuntimeException CONFLICT on stale revision
     */
    public static function update(int $residentId, array $d, int $expectRevision, ?int $actorStaffId = null): int
    {
        $row = Database::one(
            'SELECT revision FROM residents WHERE resident_id = ? AND is_deleted = 0',
            [$residentId]
        );
        if ($row === null) {
            throw new RuntimeException('NOT_FOUND: Resident does not exist or is deleted.');
        }
        if ((int) $row['revision'] !== $expectRevision) {
            throw new RuntimeException(
                'CONFLICT: Record was modified by another user; reload and retry.'
            );
        }

        $newRevision = $expectRevision + 1;
        $sets = [];
        $params = [];
        $allowed = [
            'last_name' => 0, 'first_name' => 0, 'middle_name' => 0, 'name_suffix' => 0,
            'alias_name' => 0, 'birth_date' => 0, 'birth_place' => 0, 'sex' => 0,
            'civil_status' => 0, 'citizenship' => 0, 'house_no' => 0, 'street' => 0,
            'sitio' => 0, 'purok_code' => 0, 'mobile_number' => 0, 'email' => 0,
            'verification_status' => 0, 'record_status' => 0,
        ];
        foreach ($allowed as $col => $void) {
            if (array_key_exists($col, $d)) {
                $sets[] = $col . ' = ?';
                $params[] = $d[$col];
            }
        }
        if ($sets === []) {
            return $newRevision; // nothing to do
        }
        $sets[] = 'revision = ?';
        $params[] = $newRevision;
        $params[] = $residentId;
        $params[] = $expectRevision; // WHERE guard — fails on race

        $stmt = Database::run(
            'UPDATE residents SET ' . implode(', ', $sets)
            . ' WHERE resident_id = ? AND revision = ?',
            $params
        );
        if ($stmt->rowCount() !== 1) {
            throw new RuntimeException('CONFLICT: Record was modified by another user; reload and retry.');
        }

        AuditLog::record([
            'action'      => 'resident.update',
            'record_type' => 'resident',
            'record_id'   => $residentId,
            'change_detail' => array_map(static fn ($v) => is_string($v) && strlen($v) > 120 ? mb_substr($v, 0, 120) . '…' : $v, $d),
            'outcome'     => 'success',
        ], $actorStaffId);

        return $newRevision;
    }

    /** Soft delete (resident.delete); ref is never reused. */
    public static function markDeleted(int $residentId, int $expectRevision, ?int $actorStaffId = null): void
    {
        Database::run(
            'UPDATE residents SET is_deleted = 1, record_status = "transferred", revision = revision + 1
             WHERE resident_id = ? AND revision = ?',
            [$residentId, $expectRevision]
        );
        AuditLog::record([
            'action'      => 'resident.delete',
            'record_type' => 'resident',
            'record_id'   => $residentId,
            'decision'    => 'soft-delete',
            'outcome'     => 'success',
        ], $actorStaffId);
    }

    /**
     * Sensitive field write (resident.view_sensitive required). Values are
     * stored ONLY in residents_sensitive — never on the public table.
     */
    public static function storeSensitive(int $residentId, string $fieldGroup, string $fieldKey, string $value, ?int $recordedBy = null): void
    {
        if (!in_array($fieldGroup, ['health', 'family_planning', 'program', 'disability'], true)) {
            throw new RuntimeException('VALIDATION: Unknown sensitive field group.');
        }
        Database::run(
            'INSERT INTO residents_sensitive (resident_id, field_group, field_key, field_value, recorded_by)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE field_value = VALUES(field_value), recorded_by = VALUES(recorded_by)',
            [$residentId, $fieldGroup, $fieldKey, $value, $recordedBy]
        );
        // Log the ACTION and scope, never the value.
        AuditLog::record([
            'action'      => 'resident.sensitive_write',
            'record_type' => 'resident',
            'record_id'   => $residentId,
            'scope'       => $fieldGroup . '.' . $fieldKey,
            'outcome'     => 'success',
        ], $recordedBy);
    }

    /** Sensitive read — only for holders of the sensitive-view grants. */
    public static function readSensitive(int $residentId, ?string $fieldGroup = null): array
    {
        $sql = 'SELECT field_group, field_key, field_value, recorded_at FROM residents_sensitive WHERE resident_id = ?';
        $params = [$residentId];
        if ($fieldGroup !== null) {
            $sql .= ' AND field_group = ?';
            $params[] = $fieldGroup;
        }
        return Database::all($sql, $params);
    }
}
