# Accepted frontend version

Nykko T. Manawat accepted all eight frontend phases within their verified scope on **December 21, 2026, Asia/Manila**. The frontend is frozen as a reference for backend integration. The source inventory contains 91 accepted application files. [Known limitations](Documentation/08_Backend_Checklist_and_Limitations.md)

`SHA256SUMS.txt` lists every payload file as a SHA-256 digest followed by its relative path. The manifest omits its own digest. Verify the ZIP against the SHA-256 provided with delivery, then extract it to a fresh directory and verify the manifest from the package root. In PowerShell:

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath 'BIMS_Frontend_Final_Handoff.zip'
```

```powershell
$entries = Get-Content -LiteralPath './SHA256SUMS.txt'
$paths = foreach ($entry in $entries) {
    if ($entry -cnotmatch '^([0-9A-F]{64})  (.+)$') { throw 'Invalid manifest line' }
    $expected = $Matches[1]
    $file = $Matches[2]
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash -cne $expected) {
        throw "Hash mismatch for $file"
    }
    $file
}
if (@($paths | Where-Object { $_ -clike 'BIMS-frontend/bims/*' }).Count -ne 91) {
    throw 'Unexpected application file count'
}
```

Check that the extracted package contains one `BIMS-frontend/bims/` tree, one `Documentation/` directory and the root README, version and manifest files. Keep the accepted package available for recovery and make backend changes from a separate working copy.
