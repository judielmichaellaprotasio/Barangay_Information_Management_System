<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/bootstrap.php';
$staff = bims_require_staff($staffRepository, $securityEventLogger);
$csrfToken = bims_escape(bims_csrf_token());
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Staff portal</title>
</head>
<body>
    <main>
        <h1>Staff portal</h1>
        <p>Signed in as <?= bims_escape((string) $staff['display_name']) ?>.</p>
        <p>Assigned role: <?= bims_escape((string) $staff['role_code']) ?>.</p>
        <p>This protected page is a placeholder. No resident records or admin actions are connected.</p>
        <form method="post" action="/logout.php">
            <input type="hidden" name="csrf_token" value="<?= $csrfToken ?>">
            <button type="submit">Sign out</button>
        </form>
    </main>
</body>
</html>
