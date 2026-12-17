<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    exit;
}

$staff = bims_current_staff($staffRepository, $securityEventLogger);
bims_require_valid_csrf($securityEventLogger, 'logout');
$securityEventLogger->record(
    'auth.logout',
    'completed',
    is_array($staff) ? (int) $staff['id'] : null
);
bims_clear_session();

header('Location: /login.php', true, 303);
exit;
