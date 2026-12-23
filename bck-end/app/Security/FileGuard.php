<?php
declare(strict_types=1);
/**
 * FileGuard — safe evidence upload storage (Bims\Security).
 *
 * Defends the document/evidence pipeline (doc 07):
 *  - Validates size, client name and REAL content type via finfo (not the
 *    client-supplied MIME), and re-checks magic bytes for images.
 *  - Rejects double-extension and PHP-script lookalikes.
 *  - Stores under a random name in storage/uploads/ OUTSIDE the web root
 *    (no direct URL access, ever); retrieval goes through authorized
 *    endpoints that log access.
 *  - Records SHA-256 for integrity/duplicate detection.
 *
 * NOTE (production): add antivirus scanning (ClamAV) at the hook marked
 * below before enabling uploads in the cloud phase.
 */

namespace Bims\Security;

use Bims\Config\Config;
use RuntimeException;

final class FileGuard
{
    private const IMAGE_MAGICS = [
        'image/png'     => "\x89PNG\r\n\x1a\n",
        'image/jpeg'    => "\xFF\xD8\xFF",
        'application/pdf' => '%PDF-',
    ];

    /**
     * Validate and store an upload.
     * @param array{tmp_name:string,size:int,error:int,name:string} $file from $_FILES
     * @return array{stored_path:string,mime_type:string,size_bytes:int,sha256:string}
     * @throws RuntimeException with a safe message on any rejection.
     */
    public static function store(array $file, string $subdir = 'evidence'): array
    {
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new RuntimeException('Upload failed or was not provided.');
        }
        if (!is_uploaded_file($file['tmp_name'])) {
            throw new RuntimeException('Invalid upload source.');
        }

        // 1. Size limit (server config may still allow bigger bodies).
        $maxBytes = Config::int('UPLOAD_MAX_BYTES', 5242880);
        if (($file['size'] ?? 0) <= 0 || $file['size'] > $maxBytes) {
            throw new RuntimeException('File is empty or exceeds the size limit.');
        }

        // 2. Client-supplied name is display metadata only — validate shape.
        $originalName = basename((string) ($file['name'] ?? ''));
        if ($originalName === '' || strlen($originalName) > 255) {
            throw new RuntimeException('Invalid file name.');
        }
        if (preg_match('/\.(php\d?|phtml|phar|cgi|pl|py|sh|htaccess|ini|exe|bat|cmd|js)\.*/i', $originalName)) {
            throw new RuntimeException('File type not allowed.');
        }

        // 3. REAL MIME via content sniffing (never trust client MIME).
        $allowed = array_filter(explode(',', (string) Config::get('UPLOAD_ALLOWED_MIME', 'application/pdf,image/png,image/jpeg,image/webp')));
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = (string) $finfo->file($file['tmp_name']);
        if (!in_array($mime, $allowed, true)) {
            throw new RuntimeException('File type not allowed.');
        }

        // 4. Magic-byte re-check for the formats that have them.
        if (isset(self::IMAGE_MAGICS[$mime])) {
            $head = (string) file_get_contents($file['tmp_name'], false, null, 0, 8);
            if (!str_starts_with($head, self::IMAGE_MAGICS[$mime])) {
                throw new RuntimeException('File content does not match its type.');
            }
        }

        // ANTIVIRUS HOOK (production): exec ClamAV here and reject on detection.

        // 5. Store outside web root with a random name — original name in DB only.
        $base = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'uploads';
        $dir = $base . DIRECTORY_SEPARATOR . preg_replace('/[^a-z0-9_-]/i', '', $subdir);
        if (!is_dir($dir) && !mkdir($dir, 0770, true)) {
            throw new RuntimeException('Storage unavailable.');
        }
        $ext = self::safeExtension($mime);
        $storedName = bin2hex(random_bytes(16)) . $ext; // 128-bit random, unguessable
        $dest = $dir . DIRECTORY_SEPARATOR . $storedName;

        if (!move_uploaded_file($file['tmp_name'], $dest)) {
            throw new RuntimeException('Could not persist upload.');
        }
        @chmod($dest, 0660);

        return [
            'stored_path' => $subdir . '/' . $storedName,
            'mime_type'   => $mime,
            'size_bytes'  => (int) $file['size'],
            'sha256'      => hash_file('sha256', $dest),
        ];
    }

    /** Store an API-provided base64 file after the same validation as uploads. */
    public static function storeBytes(array $file, string $subdir = 'evidence'): array
    {
        $originalName = basename((string) ($file['name'] ?? ''));
        if ($originalName === '' || strlen($originalName) > 255) {
            throw new RuntimeException('Invalid file name.');
        }
        if (preg_match('/\.(php\d?|phtml|phar|cgi|pl|py|sh|htaccess|ini|exe|bat|cmd|js)\.*/i', $originalName)) {
            throw new RuntimeException('File type not allowed.');
        }

        $content = base64_decode((string) ($file['content'] ?? ''), true);
        if ($content === false) {
            throw new RuntimeException('Invalid file content.');
        }
        $maxBytes = Config::int('UPLOAD_MAX_BYTES', 5242880);
        if ($content === '' || strlen($content) > $maxBytes) {
            throw new RuntimeException('File is empty or exceeds the size limit.');
        }

        $base = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'uploads';
        if (!is_dir($base) && !mkdir($base, 0770, true)) {
            throw new RuntimeException('Storage unavailable.');
        }
        $temp = tempnam($base, 'api-upload-');
        if ($temp === false || file_put_contents($temp, $content) === false) {
            if ($temp !== false) {
                @unlink($temp);
            }
            throw new RuntimeException('Could not persist upload.');
        }

        try {
            $allowed = array_filter(explode(',', (string) Config::get('UPLOAD_ALLOWED_MIME', 'application/pdf,image/png,image/jpeg,image/webp')));
            $finfo = new \finfo(FILEINFO_MIME_TYPE);
            $mime = (string) $finfo->file($temp);
            if (!in_array($mime, $allowed, true)) {
                throw new RuntimeException('File type not allowed.');
            }
            if (isset(self::IMAGE_MAGICS[$mime])) {
                $head = (string) file_get_contents($temp, false, null, 0, 8);
                if (!str_starts_with($head, self::IMAGE_MAGICS[$mime])) {
                    throw new RuntimeException('File content does not match its type.');
                }
            }

            $dir = $base . DIRECTORY_SEPARATOR . preg_replace('/[^a-z0-9_-]/i', '', $subdir);
            if (!is_dir($dir) && !mkdir($dir, 0770, true)) {
                throw new RuntimeException('Storage unavailable.');
            }
            $dest = $dir . DIRECTORY_SEPARATOR . bin2hex(random_bytes(16)) . self::safeExtension($mime);
            if (!rename($temp, $dest)) {
                throw new RuntimeException('Could not persist upload.');
            }
            @chmod($dest, 0660);
            return [
                'stored_path' => preg_replace('/[^a-z0-9_-]/i', '', $subdir) . '/' . basename($dest),
                'mime_type'   => $mime,
                'size_bytes'  => strlen($content),
                'sha256'      => hash_file('sha256', $dest),
            ];
        } finally {
            if (is_file($temp)) {
                @unlink($temp);
            }
        }
    }

    /** Resolve a stored path for authorized streaming; refuses traversal. */
    public static function resolve(string $relativeStoredPath): ?string
    {
        $base = realpath(dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'uploads');
        if ($base === false) {
            return null;
        }
        $target = realpath($base . DIRECTORY_SEPARATOR . $relativeStoredPath);
        if ($target === false || !str_starts_with($target, $base . DIRECTORY_SEPARATOR)) {
            return null; // traversal attempt or missing file
        }
        return $target;
    }

    private static function safeExtension(string $mime): string
    {
        return match ($mime) {
            'application/pdf' => '.pdf',
            'image/png'       => '.png',
            'image/jpeg'      => '.jpg',
            'image/webp'      => '.webp',
            default           => '.bin',
        };
    }
}
