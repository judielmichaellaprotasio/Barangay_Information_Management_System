<?php
declare(strict_types=1);

use Bims\Auth\StaffRepository;
use Bims\Logging\SecurityEventLogger;

function bims_escape(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function bims_csrf_token(): string
{
    if (!isset($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}

function bims_require_valid_csrf(SecurityEventLogger $eventLogger, string $action): void
{
    $submittedToken = $_POST['csrf_token'] ?? null;
    $sessionToken = $_SESSION['csrf_token'] ?? null;
    if (
        !is_string($submittedToken)
        || !is_string($sessionToken)
        || !hash_equals($sessionToken, $submittedToken)
    ) {
        $eventLogger->record(
            'security.csrf.rejected',
            'blocked',
            null,
            null,
            ['action' => $action]
        );
        http_response_code(403);
        header('Content-Type: text/plain; charset=UTF-8');
        echo 'Request denied.';
        exit;
    }
}

function bims_clear_session(): void
{
    $_SESSION = [];
    $cookieParameters = session_get_cookie_params();

    if (ini_get('session.use_cookies')) {
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $cookieParameters['path'],
            'domain' => $cookieParameters['domain'],
            'secure' => $cookieParameters['secure'],
            'httponly' => $cookieParameters['httponly'],
            'samesite' => $cookieParameters['samesite'] ?? 'Lax',
        ]);
    }

    session_destroy();
}

function bims_current_staff(
    StaffRepository $staffRepository,
    SecurityEventLogger $eventLogger
): ?array
{
    $staffId = $_SESSION['staff_id'] ?? null;
    $authenticatedAt = $_SESSION['authenticated_at'] ?? null;
    $lastActivityAt = $_SESSION['last_activity_at'] ?? null;
    $now = time();

    if (
        !is_int($staffId)
        || $staffId < 1
        || !is_int($authenticatedAt)
        || !is_int($lastActivityAt)
        || ($now - $lastActivityAt) > 900
        || ($now - $authenticatedAt) > 28800
    ) {
        if (isset($_SESSION['staff_id'])) {
            if (is_int($staffId) && $staffId > 0) {
                $eventLogger->record('auth.session.expired', 'expired', $staffId);
            }
            bims_clear_session();
        }

        return null;
    }

    $staff = $staffRepository->findActiveById($staffId);
    if ($staff === null) {
        $eventLogger->record('auth.session.revoked', 'denied', $staffId);
        bims_clear_session();
        return null;
    }

    $_SESSION['last_activity_at'] = $now;

    return $staff;
}

function bims_require_staff(
    StaffRepository $staffRepository,
    SecurityEventLogger $eventLogger
): array
{
    $staff = bims_current_staff($staffRepository, $eventLogger);
    if ($staff === null) {
        header('Location: /login.php', true, 303);
        exit;
    }

    return $staff;
}

function bims_require_any_role(
    StaffRepository $staffRepository,
    SecurityEventLogger $eventLogger,
    array $allowedRoles
): array
{
    $staff = bims_require_staff($staffRepository, $eventLogger);
    if (!in_array($staff['role_code'], $allowedRoles, true)) {
        http_response_code(403);
        header('Content-Type: text/plain; charset=UTF-8');
        echo 'Access denied.';
        exit;
    }

    return $staff;
}
