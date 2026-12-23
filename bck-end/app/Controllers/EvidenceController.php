<?php
declare(strict_types=1);

namespace Bims\Controllers;

use Bims\Core\Database;
use Bims\Core\Request;
use Bims\Core\Response;
use Bims\Models\AuditLog;
use Bims\Security\FileGuard;
use Bims\Security\Validator;

final class EvidenceController
{
    /** POST /api/public/evidence/upload — public request evidence upload. */
    public function publicUpload(Request $req): never
    {
        $body = $req->jsonBody();
        $v = (new Validator())
            ->field('request_ref', $body['request_ref'] ?? null)->required()->string(24, 24)
            ->field('purpose', $body['purpose'] ?? null)->required()->string(2, 120)
            ->field('evidence_type', $body['evidence_type'] ?? null)->required()->string(2, 60)
            ->field('file_name', $body['file_name'] ?? null)->required()->string(1, 255)
            ->field('content', $body['content'] ?? null)->required()->string(1, 7340032);

        if ($v->fails()) {
            Response::unprocessable('One or more fields are invalid.', $v->errors());
        }

        $clean = $v->validated();
        $ref = strtoupper($clean['request_ref']);
        if (!preg_match('/^[0-9A-F]{24}$/', $ref)) {
            Response::notFound('Not found.');
        }
        $request = Database::one(
            'SELECT request_id FROM document_requests WHERE request_ref = ? LIMIT 1',
            [$ref]
        );
        if ($request === null) {
            Response::notFound('Not found.');
        }

        try {
            $stored = FileGuard::storeBytes([
                'name' => $clean['file_name'],
                'content' => $clean['content'],
            ], 'document_request');
        } catch (\RuntimeException $e) {
            Response::unprocessable($e->getMessage());
        }

        $id = Database::insert(
            'INSERT INTO evidence_files
               (owner_type, owner_id, purpose, evidence_type, availability,
                stored_path, original_name, mime_type, size_bytes, sha256,
                verification_status)
             VALUES ("document_request", ?, ?, ?, "attached", ?, ?, ?, ?, ?, "unverified")',
            [
                (int) $request['request_id'],
                $clean['purpose'],
                $clean['evidence_type'],
                $stored['stored_path'],
                $clean['file_name'],
                $stored['mime_type'],
                $stored['size_bytes'],
                $stored['sha256'],
            ]
        );
        AuditLog::record([
            'action' => 'document.request.evidence_upload',
            'record_type' => 'document_request',
            'record_id' => (int) $request['request_id'],
            'request_ref' => $ref,
            'scope' => $clean['evidence_type'],
            'outcome' => 'success',
        ], null, 'public:anonymous');

        Response::ok(['evidence_id' => $id]);
    }
}
