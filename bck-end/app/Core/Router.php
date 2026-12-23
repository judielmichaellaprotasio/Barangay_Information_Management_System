<?php
declare(strict_types=1);
/**
 * Router — minimal front-controller router (Bims\Core).
 *
 * Routes are (method, path-pattern) => [ControllerClass, 'method'].
 * Patterns support {param} segments (validated in controllers).
 * All API routes go through SecurityHeaders, session boot and CSRF
 * before reaching the controller.
 */

namespace Bims\Core;

final class Router
{
    /** @var array<string, array<string, array{0:class-string,1:string}>> */
    private array $routes = [];

    public function add(string $method, string $pattern, string $class, string $action): void
    {
        $this->routes[strtoupper($method)][$pattern] = [$class, $action];
    }

    public function get(string $pattern, string $class, string $action): void
    {
        $this->add('GET', $pattern, $class, $action);
    }

    public function post(string $pattern, string $class, string $action): void
    {
        $this->add('POST', $pattern, $class, $action);
    }

    public function dispatch(Request $request): void
    {
        $path = $request->path();
        $method = $request->method();

        foreach ($this->routes[$method] ?? [] as $pattern => $handler) {
            $regex = '#^' . preg_replace('#\{([a-zA-Z_]+)\}#', '(?P<$1>[^/]+)', $pattern) . '$#';
            if (preg_match($regex, $path, $m)) {
                $params = array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);
                [$class, $action] = $handler;
                $controller = new $class();
                $controller->$action($request, $params);
                return;
            }
        }

        Response::notFound('Unknown endpoint.');
    }
}
