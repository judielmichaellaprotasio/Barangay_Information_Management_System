<?php
declare(strict_types=1);
/**
 * BIMS front controller (public/index.php).
 *
 * Request pipeline (doc 07 — enforce before business logic):
 *   1. autoload + config
 *   2. security headers (CSP, anti-clickjacking, nosniff)
 *   3. hardened session boot (HttpOnly/Lax cookie, idle timeout, UA bind)
 *   4. CSRF enforcement on all unsafe methods except login
 *      (login is protected by DB rate-limiting + account lockout instead;
 *       the login response returns the session's CSRF token)
 *   5. router dispatch to controllers
 */

require dirname(__DIR__) . '/autoload.php';

use Bims\Config\Config;
use Bims\Controllers\AuthController;
use Bims\Controllers\DocumentRequestController;
use Bims\Controllers\EvidenceController;
use Bims\Controllers\WorkspaceController;
use Bims\Controllers\ResidentController;
use Bims\Core\Request;
use Bims\Core\Response;
use Bims\Core\Router;
use Bims\Health\HealthController;
use Bims\Security\CSRF;
use Bims\Security\SecurityHeaders;
use Bims\Security\SessionManager;

Config::load(dirname(__DIR__) . '/.env');

SecurityHeaders::send();
SessionManager::boot();

$req = new Request();

// CSRF on state-changing methods. Login is exempt: an anonymous caller has
// no session token yet, and brute-force is already throttled + locked out.
$unsafe = in_array($req->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true);
$publicVerify = preg_match('#^api/public/requests/[0-9A-F]{24}/verify$#i', $req->path()) === 1;
if ($unsafe && !$publicVerify && !in_array($req->path(), ['api/auth/login', 'api/public/documents/requests', 'api/public/evidence/upload', 'api/public/workspace/state'], true)) {
    CSRF::enforce($req);
}

$router = new Router();
$router->get('api/health', HealthController::class, 'status');

// Auth
$router->post('api/auth/login', AuthController::class, 'login');
$router->get('api/auth/me', AuthController::class, 'me');
$router->post('api/auth/password', AuthController::class, 'rotatePassword');
$router->post('api/auth/logout', AuthController::class, 'logout');

// Residents
$router->get('api/residents', ResidentController::class, 'list');
$router->get('api/residents/{id}', ResidentController::class, 'show');
$router->post('api/residents', ResidentController::class, 'store');
$router->add('PUT', 'api/residents/{id}', ResidentController::class, 'update');

// Document requests
$router->post('api/documents/requests', DocumentRequestController::class, 'create');
$router->get('api/documents/requests/{id}', DocumentRequestController::class, 'show');
$router->post('api/documents/requests/{id}/transition', DocumentRequestController::class, 'transition');
$router->post('api/documents/requests/{id}/issue', DocumentRequestController::class, 'issue');
$router->get('api/public/requests/{ref}', DocumentRequestController::class, 'publicStatus');
$router->post('api/public/requests/{ref}/verify', DocumentRequestController::class, 'publicVerify');
$router->post('api/public/documents/requests', DocumentRequestController::class, 'publicCreate');
$router->post('api/public/evidence/upload', EvidenceController::class, 'publicUpload');
$router->get('api/workspace/state', WorkspaceController::class, 'get');
$router->add('PUT', 'api/workspace/state', WorkspaceController::class, 'put');
$router->get('api/public/workspace/state', WorkspaceController::class, 'publicGet');
$router->add('PUT', 'api/public/workspace/state', WorkspaceController::class, 'publicPut');

try {
    $router->dispatch($req);
} catch (\Throwable $e) {
    Response::serverError($e);
}
