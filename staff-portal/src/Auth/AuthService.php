<?php
declare(strict_types=1);

namespace Bims\Auth;

use Bims\Logging\SecurityEventLogger;
use Bims\Security\LoginRateLimiter;

final class AuthService
{
    private string $dummyPasswordHash;

    public function __construct(
        private StaffRepository $staffRepository,
        private LoginRateLimiter $rateLimiter,
        private SecurityEventLogger $eventLogger
    ) {
        $this->dummyPasswordHash = password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT);
    }

    public function authenticate(string $email, string $password, ?string $sourceIp): ?array
    {
        $normalizedEmail = strtolower(trim($email));

        if ($this->rateLimiter->isBlocked($normalizedEmail, $sourceIp)) {
            return null;
        }

        $account = filter_var($normalizedEmail, FILTER_VALIDATE_EMAIL) === false
            ? null
            : $this->staffRepository->findActiveByEmail($normalizedEmail);

        $passwordHash = is_array($account) && is_string($account['password_hash'])
            ? $account['password_hash']
            : $this->dummyPasswordHash;
        $passwordMatches = password_verify($password, $passwordHash);

        if (!is_array($account) || !$passwordMatches) {
            $limitReached = $this->rateLimiter->recordFailure($normalizedEmail, $sourceIp);
            $this->eventLogger->record(
                'auth.login.failed',
                'denied',
                null,
                $normalizedEmail,
                ['reason' => 'invalid_credentials']
            );
            if ($limitReached) {
                $this->eventLogger->record(
                    'auth.login.rate_limited',
                    'blocked',
                    null,
                    $normalizedEmail,
                    ['reason' => 'attempt_limit']
                );
            }

            return null;
        }

        $staffId = (int) $account['id'];
        if (password_needs_rehash($passwordHash, PASSWORD_DEFAULT)) {
            $this->staffRepository->updatePasswordHash(
                $staffId,
                password_hash($password, PASSWORD_DEFAULT)
            );
        }

        $this->rateLimiter->clearAccount($normalizedEmail);
        $this->eventLogger->record(
            'auth.login.succeeded',
            'allowed',
            $staffId,
            $normalizedEmail
        );

        return [
            'id' => $staffId,
            'display_name' => (string) $account['display_name'],
            'role_code' => (string) $account['role_code'],
        ];
    }
}
