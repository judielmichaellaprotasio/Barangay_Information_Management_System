<?php
declare(strict_types=1);
/**
 * Validator — field-level validation and XSS-safe output (Bims\Security).
 *
 * Server-side validation is authoritative (doc 03: "keep shared
 * validation near the service that owns the write"). Escaper helpers are
 * the ONLY sanctioned way to echo user data into HTML contexts.
 */

namespace Bims\Security;

final class Validator
{
    /** @var array<string,string> field => problem */
    private array $errors = [];
    /** @var array<string,mixed> validated values */
    private array $clean = [];

    public function field(string $name, mixed $value): self
    {
        $this->current = $name;
        $this->currentValue = $value;
        return $this;
    }

    private string $current = '';
    private mixed $currentValue = null;

    public function required(): self
    {
        if ($this->currentValue === null || (is_string($this->currentValue) && trim($this->currentValue) === '')) {
            $this->errors[$this->current] = 'This field is required.';
        }
        return $this;
    }

    public function string(int $min = 0, int $max = 255): self
    {
        $v = $this->currentValue;
        if ($v === null) {
            return $this;
        }
        if (!is_string($v) || mb_strlen(trim($v)) < $min || mb_strlen(trim($v)) > $max) {
            $this->errors[$this->current] = "Must be a string of {$min}-{$max} characters.";
        } else {
            $this->clean[$this->current] = trim($v);
        }
        return $this;
    }

    public function email(): self
    {
        $v = $this->currentValue;
        if ($v === null || $v === '') {
            return $this;
        }
        if (!is_string($v) || filter_var($v, FILTER_VALIDATE_EMAIL) === false || strlen($v) > 190) {
            $this->errors[$this->current] = 'Must be a valid email address.';
        } else {
            $this->clean[$this->current] = strtolower(trim($v));
        }
        return $this;
    }

    /** Philippine mobile: 09xxxxxxxxx or +639xxxxxxxxx → normalized +63… */
    public function mobile(): self
    {
        $v = $this->currentValue;
        if ($v === null || $v === '') {
            return $this;
        }
        if (!is_string($v)) {
            $this->errors[$this->current] = 'Invalid mobile number.';
            return $this;
        }
        $digits = preg_replace('/\D/', '', $v);
        if (str_starts_with($digits, '63')) {
            $digits = '0' . substr($digits, 2);
        }
        if (preg_match('/^09\d{9}$/', $digits) !== 1) {
            $this->errors[$this->current] = 'Must be a PH mobile number (09XXXXXXXXX).';
        } else {
            $this->clean[$this->current] = '+63' . substr($digits, 1);
        }
        return $this;
    }

    public function date(): self
    {
        $v = $this->currentValue;
        if ($v === null || $v === '') {
            return $this;
        }
        $d = \DateTime::createFromFormat('Y-m-d', (string) $v);
        if ($d === false || $d->format('Y-m-d') !== $v) {
            $this->errors[$this->current] = 'Must be a valid date (YYYY-MM-DD).';
        } else {
            $this->clean[$this->current] = $v;
        }
        return $this;
    }

    /** Date that must not be in the future (birth dates, event dates). */
    public function pastDate(): self
    {
        if ($this->date()->hasError($this->current)) {
            return $this;
        }
        $v = (string) $this->currentValue;
        if (strtotime($v) > time()) {
            $this->errors[$this->current] = 'Date cannot be in the future.';
        } else {
            $this->clean[$this->current] = $v;
        }
        return $this;
    }

    public function inList(array $allowed): self
    {
        $v = $this->currentValue;
        if ($v === null || $v === '') {
            return $this;
        }
        if (!in_array($v, $allowed, true)) {
            $this->errors[$this->current] = 'Invalid selection.';
        } else {
            $this->clean[$this->current] = $v;
        }
        return $this;
    }

    /** One of the exact frozen purok codes; normalizes 'Purok 3A' → PRK3A. */
    public function purok(): self
    {
        $v = $this->currentValue;
        if ($v === null || $v === '') {
            return $this;
        }
        $code = null;
        if (is_string($v) && preg_match('/^(?:purok|prk)?\s*(\d+[A-Z]?)$/i', trim($v), $m)) {
            $candidate = 'PRK' . strtoupper($m[1]);
            $row = \Bims\Core\Database::one('SELECT purok_code FROM puroks WHERE purok_code = ?', [$candidate]);
            $code = $row['purok_code'] ?? null;
        }
        if ($code === null) {
            $this->errors[$this->current] = 'Unknown purok; use the official master list.';
        } else {
            $this->clean[$this->current] = $code;
        }
        return $this;
    }

    public function int(int $min = PHP_INT_MIN, int $max = PHP_INT_MAX): self
    {
        $v = $this->currentValue;
        if ($v === null || $v === '') {
            return $this;
        }
        if (filter_var($v, FILTER_VALIDATE_INT, ['options' => ['min_range' => $min, 'max_range' => $max]]) === false) {
            $this->errors[$this->current] = "Must be an integer between {$min} and {$max}.";
        } else {
            $this->clean[$this->current] = (int) $v;
        }
        return $this;
    }

    private function hasError(string $field): bool
    {
        return isset($this->errors[$field]);
    }

    public function fails(): bool
    {
        return $this->errors !== [];
    }

    /** @return array<string,string> */
    public function errors(): array
    {
        return $this->errors;
    }

    /** @return array<string,mixed> validated values only */
    public function validated(): array
    {
        return $this->clean;
    }

    // ---- Output escaping (XSS) --------------------------------------

    /** Escape for HTML body context. */
    public static function e(?string $value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /** Escape for HTML attribute context. */
    public static function attr(?string $value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /** Escape for use inside a JavaScript string literal. */
    public static function js(?string $value): string
    {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?: '""';
    }
}
