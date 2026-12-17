<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/bootstrap.php';

if (bims_current_staff($staffRepository, $securityEventLogger) !== null) {
    header('Location: /dashboard.php', true, 303);
    exit;
}

$requestMethod = $_SERVER['REQUEST_METHOD'] ?? '';
if (!in_array($requestMethod, ['GET', 'POST'], true)) {
    http_response_code(405);
    header('Allow: GET, POST');
    exit;
}

$signInFailed = false;
if ($requestMethod === 'POST') {
    bims_require_valid_csrf($securityEventLogger, 'login');

    $emailInput = $_POST['email'] ?? null;
    $password = $_POST['password'] ?? null;

    $email = is_string($emailInput) && strlen($emailInput) <= 254 ? $emailInput : '';
    $password = is_string($password) && strlen($password) <= 4096 ? $password : '';
    $sourceIp = $_SERVER['REMOTE_ADDR'] ?? null;
    $sourceIp = is_string($sourceIp) && filter_var($sourceIp, FILTER_VALIDATE_IP) !== false
        ? $sourceIp
        : null;
    $account = $authService->authenticate($email, $password, $sourceIp);

    if (is_array($account)) {
        if (!session_regenerate_id(true)) {
            throw new RuntimeException('Unable to rotate the session identifier.');
        }
        $_SESSION = [
            'staff_id' => $account['id'],
            'authenticated_at' => time(),
            'last_activity_at' => time(),
            'csrf_token' => bin2hex(random_bytes(32)),
        ];

        header('Location: /dashboard.php', true, 303);
        exit;
    }

    $signInFailed = true;
}

$csrfToken = bims_escape(bims_csrf_token());
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Staff sign in</title>
</head>
<body>
    <main>
        <h1>Staff sign in</h1>
        <?php if ($signInFailed): ?>
            <p role="alert">Sign-in failed. Check your details or contact the system administrator.</p>
        <?php endif; ?>
        <form method="post" action="/login.php">
            <input type="hidden" name="csrf_token" value="<?= $csrfToken ?>">
            <div>
                <label for="email">Email</label>
                <input id="email" name="email" type="email" maxlength="254" autocomplete="username" required>
            </div>
            <div>
                <label for="password">Password</label>
                <input id="password" name="password" type="password" maxlength="4096" autocomplete="current-password" required>
            </div>
            <button type="submit">Sign in</button>
        </form>
    </main>
</body>
</html>
