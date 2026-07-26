param(
    [Parameter(Mandatory = $true)]
    [string]$FrontendUrl,

    [Parameter(Mandatory = $true)]
    [string]$ApiUrl
)

$ErrorActionPreference = "Stop"
$frontend = $FrontendUrl.TrimEnd("/")
$api = $ApiUrl.TrimEnd("/")

function Assert-Request {
    param(
        [string]$Name,
        [string]$Uri,
        [hashtable]$Headers = @{}
    )

    $response = Invoke-WebRequest -Uri $Uri -Headers $Headers -UseBasicParsing
    if ($response.StatusCode -lt 200 -or $response.StatusCode -ge 400) {
        throw "$Name failed with HTTP $($response.StatusCode)"
    }
    Write-Host "[PASS] $Name - HTTP $($response.StatusCode)"
    return $response
}

Assert-Request -Name "Frontend" -Uri $frontend | Out-Null
Assert-Request -Name "PWA manifest" -Uri "$frontend/manifest.webmanifest" | Out-Null
Assert-Request -Name "Service worker" -Uri "$frontend/serviceWorker.js" | Out-Null
Assert-Request -Name "API health" -Uri "$api/api/health" | Out-Null
Assert-Request -Name "Database health" -Uri "$api/api/db/health" | Out-Null

$preflight = Invoke-WebRequest `
    -Uri "$api/api/chat" `
    -Method Options `
    -Headers @{
        Origin = $frontend
        "Access-Control-Request-Method" = "POST"
        "Access-Control-Request-Headers" = "Content-Type"
    } `
    -UseBasicParsing

$allowedOrigin = $preflight.Headers["Access-Control-Allow-Origin"]
if ($allowedOrigin -ne $frontend) {
    throw "CORS check failed. Expected $frontend, received $allowedOrigin"
}

Write-Host "[PASS] CORS allows only the configured production frontend"
Write-Host "Production smoke checks completed successfully."
