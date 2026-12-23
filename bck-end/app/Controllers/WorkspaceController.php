<?php
declare(strict_types=1);

namespace Bims\Controllers;

use Bims\Core\Database;
use Bims\Core\Request;
use Bims\Core\Response;
use Bims\Models\AuditLog;
use Bims\Security\AuthManager;

final class WorkspaceController
{
    private const PUBLIC_KEY = '/^PUB-[A-F0-9]{32}$/';

    /** GET /api/workspace/state — load this staff member's demo workspace. */
    public function get(Request $req): never
    {
        $staff = AuthManager::currentStaff();
        if ($staff === null) {
            Response::unauthorized('Not authenticated.');
        }
        $row = Database::one(
            'SELECT state_json, revision FROM workspace_state WHERE staff_id = ? LIMIT 1',
            [(int) $staff['staff_id']]
        );
        $state = $row === null ? null : json_decode((string) $row['state_json'], true);
        if ($row !== null && !is_array($state)) {
            Response::serverError(new \RuntimeException('Stored workspace state is invalid.'));
        }
        Response::ok([
            'state' => $state,
            'revision' => $row === null ? 0 : (int) $row['revision'],
        ]);
    }

    /** PUT /api/workspace/state — save the complete demo workspace state. */
    public function put(Request $req): never
    {
        $staff = AuthManager::currentStaff();
        if ($staff === null) {
            Response::unauthorized('Not authenticated.');
        }
        $state = $req->input('state');
        if (!is_array($state)) {
            Response::badRequest('Workspace state must be a JSON object.');
        }
        $json = json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        Database::run(
            'INSERT INTO workspace_state (staff_id, state_json, revision)
             VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), revision = revision + 1',
            [(int) $staff['staff_id'], $json]
        );
        $row = Database::one(
            'SELECT revision FROM workspace_state WHERE staff_id = ? LIMIT 1',
            [(int) $staff['staff_id']]
        );
        AuditLog::record([
            'action' => 'workspace.state.save',
            'record_type' => 'workspace',
            'record_id' => (int) $staff['staff_id'],
            'outcome' => 'success',
        ], (int) $staff['staff_id'], $staff['username']);
        Response::ok(['revision' => (int) ($row['revision'] ?? 0)]);
    }

    /** GET /api/public/workspace/state — load public browser workspace. */
    public function publicGet(Request $req): never
    {
        $key = strtoupper(trim((string) $req->query('state_key', '')));
        if (!preg_match(self::PUBLIC_KEY, $key)) {
            Response::badRequest('Invalid public workspace key.');
        }
        $row = Database::one(
            'SELECT state_json, revision FROM public_workspace_state WHERE state_key = ? LIMIT 1',
            [$key]
        );
        $state = $row === null ? null : json_decode((string) $row['state_json'], true);
        if ($row !== null && !is_array($state)) {
            Response::serverError(new \RuntimeException('Stored public workspace state is invalid.'));
        }
        Response::ok([
            'state' => $state,
            'revision' => $row === null ? 0 : (int) $row['revision'],
        ]);
    }

    /** PUT /api/public/workspace/state — save public browser workspace. */
    public function publicPut(Request $req): never
    {
        $body = $req->jsonBody();
        $key = strtoupper(trim((string) ($body['state_key'] ?? '')));
        if (!preg_match(self::PUBLIC_KEY, $key)) {
            Response::badRequest('Invalid public workspace key.');
        }
        $state = $body['state'] ?? null;
        if (!is_array($state)) {
            Response::badRequest('Workspace state must be a JSON object.');
        }
        $json = json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        Database::run(
            'INSERT INTO public_workspace_state (state_key, state_json, revision)
             VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), revision = revision + 1',
            [$key, $json]
        );
        $row = Database::one(
            'SELECT revision FROM public_workspace_state WHERE state_key = ? LIMIT 1',
            [$key]
        );
        AuditLog::record([
            'action' => 'public.workspace.state.save',
            'record_type' => 'public_workspace',
            'record_id' => $key,
            'outcome' => 'success',
        ], null, 'public:anonymous');
        Response::ok(['revision' => (int) ($row['revision'] ?? 0)]);
    }
}
