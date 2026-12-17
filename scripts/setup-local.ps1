$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $projectRoot '.env'
if (Test-Path -LiteralPath $envPath) {
    throw 'A .env file already exists. It was left unchanged.'
}

function New-RandomHexSecret {
    param([int]$ByteCount = 32)

    $bytes = New-Object byte[] $ByteCount
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $generator.GetBytes($bytes)
    }
    finally {
        $generator.Dispose()
    }

    return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}

$lines = @(
    'APP_PORT=8080',
    'MYSQL_DATABASE=bims_backend',
    'MYSQL_USER=bims_app',
    "MYSQL_PASSWORD=$(New-RandomHexSecret)",
    "MYSQL_ROOT_PASSWORD=$(New-RandomHexSecret)",
    "BIMS_LOG_HMAC_KEY=$(New-RandomHexSecret)",
    'BIMS_APP_ENV=development',
    'BIMS_SESSION_COOKIE_SECURE=0',
    'BIMS_LOGIN_MAX_ATTEMPTS=5',
    'BIMS_LOGIN_WINDOW_SECONDS=900',
    'BIMS_LOGIN_BLOCK_SECONDS=900'
)

[System.IO.File]::WriteAllLines($envPath, $lines, [System.Text.Encoding]::ASCII)
Write-Output 'Created a local .env with random secrets. It is ignored by Git and must never be deployed as production configuration.'
