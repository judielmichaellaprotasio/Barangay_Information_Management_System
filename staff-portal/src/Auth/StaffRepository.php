<?php
declare(strict_types=1);

namespace Bims\Auth;

use PDO;

final class StaffRepository
{
    public function __construct(private PDO $pdo)
    {
    }

    public function findActiveByEmail(string $email): ?array
    {
        $statement = $this->pdo->prepare(
            'SELECT id, display_name, role_code, password_hash
             FROM staff_accounts
             WHERE email = :email AND is_active = 1'
        );
        $statement->execute(['email' => $email]);
        $account = $statement->fetch();

        return is_array($account) ? $account : null;
    }

    public function findActiveById(int $staffId): ?array
    {
        $statement = $this->pdo->prepare(
            'SELECT id, display_name, role_code
             FROM staff_accounts
             WHERE id = :staff_id AND is_active = 1'
        );
        $statement->execute(['staff_id' => $staffId]);
        $staff = $statement->fetch();

        return is_array($staff) ? $staff : null;
    }

    public function updatePasswordHash(int $staffId, string $passwordHash): void
    {
        $statement = $this->pdo->prepare(
            'UPDATE staff_accounts
             SET password_hash = :password_hash
             WHERE id = :staff_id'
        );
        $statement->execute([
            'password_hash' => $passwordHash,
            'staff_id' => $staffId,
        ]);
    }
}
