<?php
declare(strict_types=1);
/**
 * AuthController — login / logout / me / password rotate (Bims\Controllers).
 *
 * Maps doc-03 error codes:
 *   AUTH_LOCKED → 429 (Retry-After), AUTH_FAILED → 401,
 *   FORBIDDEN   → 403, VALIDATION  → 422.
 */

namespace Bims\Controllers;

use Bims\Core\Request;
use Bims\Core\Response;
use Bims\Models\AuditLog;
use Bims\Security\AuthManager;
use Bims\Security\RBAC;
use Bims\Security\RateLimiter;
use Bims\Security\Validator;

final class AuthController
{
    public function login(Request $req): never
    {
        $body = $req->jsonBody();
        $username = trim((string) ($body['username'] ?? ''));
        $password = (string) ($body['password'] ?? '');
        if ($username === '' || $password === '') {
            Response::unprocessable('AUTH_FAILED: Username and password are required.', ['fields' => ['username' => 'required', 'password' => 'required']]);
        }

        $ip = $req->clientIp();
        try {
            $staff = AuthManager::login($username, $password, $ip);
        } catch (\RuntimeException $e) {
            $msg = $e->getMessage();
            if (str_starts_with($msg, 'AUTH_LOCKED')) {
                AuditLog::record([
                    'action'    => 'auth.login',
                    'decision'  => 'locked',
                    'outcome'   => 'denied',
                    'ip_hash'   => RateLimiter::hashIp($ip),
                    'request_ref' => null,
                ], null, 'staff:' . $username);
                Response::tooManyAttempts(max(60, (int) substr($msg, strlen('AUTH_LOCKED: '))));
            }
            AuditLog::record([
                'action'    => 'auth.login',
                'decision'  => 'failed',
                'outcome'   => 'denied',
                'ip_hash'   => RateLimiter::hashIp($ip),
                'request_ref' => null,
            ], null, 'staff:' . $username);
            Response::unauthorized('Invalid username or password.');
        }

        // must_rotate: session is granted but restricted — only the
        // password endpoint is usable until a new password is set.
        $restricted = (int) ($staff['must_rotate'] ?? 0) === 1;
        AuditLog::record([
            'action'    => 'auth.login',
            'record_type' => 'staff',
            'record_id' => (int) $staff['staff_id'],
            'decision'  => $restricted ? 'restricted_must_rotate' : 'granted',
            'outcome'   => 'success',
            'ip_hash'   => RateLimiter::hashIp($ip),
        ], (int) $staff['staff_id'], $staff['username']);

        Response::ok([
            'staff_id'   => (int) $staff['staff_id'],
            'username'   => $staff['username'],
            'full_name'  => $staff['full_name'],
            'roles'      => RBAC::rolesForStaff((int) $staff['staff_id']),
            'permissions' => $restricted ? ['staff.password.rotate'] : $staff['permissions'],
            'must_rotate' => $restricted,
            'csrf'       => \Bims\Security\CSRF::token(),
        ]);
    }

    /** Public: /api/auth/me — current staff + grants. */
    public function me(Request $req): never
    {
        $staff = AuthManager::currentStaff();
        if ($staff === null) {
            Response::unauthorized('Not authenticated.');
        }
        Response::ok([
            'staff_id'   => (int) $staff['staff_id'],
            'username'   => $staff['username'],
            'full_name'  => $staff['full_name'],
            'roles'      => RBAC::rolesForStaff((int) $staff['staff_id']),
            'permissions' => $staff['permissions'],
            'must_rotate' => (int) ($staff['must_rotate'] ?? 0) === 1,
        ]);
    }

    /** POST /api/auth/password — self-service rotation. */
    public function rotatePassword(Request $req): never
    {
        $staff = AuthManager::currentStaff();
        if ($staff === null) {
            Response::unauthorized('Not authenticated.');
        }
        // The restricted must_rotate flow allows ONLY this + logout.
        $mustRotate = (int) ($staff['must_rotate'] ?? 0) === 1;
        if (!$mustRotate) {
            try {
                RBAC::require($staff, 'staff.password.rotate');
            } catch (\RuntimeException) {
                Response::forbidden('You are not allowed to change your password from this role.');
            }
        }
        $body = $req->jsonBody();
        $new = (string) ($body['new_password'] ?? '');
        try {
            AuthManager::changePassword((int) $staff['staff_id'], $new);
        } catch (\RuntimeException $e) {
            if (str_starts_with($e->getMessage(), 'VALIDATION:')) {
                Response::unprocessable(substr($e->getMessage(), strlen('VALIDATION: ')));
            }
            Response::serverError($e);
        }
        AuditLog::record([
            'action'      => 'auth.password.rotate',
            'record_type' => 'staff',
            'record_id'   => (int) $staff['staff_id'],
            'decision'    => 'rotated',
            'outcome'     => 'success',
        ], (int) $staff['staff_id'], $staff['username']);
        Response::ok(['message' => 'Password updated; please log in again.']);
    }

    public function logout(Request $req): never
    {
        $staff = AuthManager::currentStaff();
        if ($staff !== null) {
            AuditLog::record([
                'action'      => 'auth.logout',
                'record_type' => 'staff',
                'record_id'   => (int) $staff['staff_id'],
                'outcome'     => 'success',
            ], (int) $staff['staff_id'], $staff['username']);
        }
        AuthManager::logout();
        Response::ok(['message' => 'Signed out.']);
    }
}
