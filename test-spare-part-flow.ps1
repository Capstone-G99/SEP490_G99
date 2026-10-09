# Test Script - SparePart Module End-to-End
# Chạy: powershell -ExecutionPolicy Bypass -File test-spare-part-flow.ps1

$BASE = "http://localhost:5000"
$headers = @{}
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Login {
    $body = '{"email":"admin@pianobeauty.local","password":"PianoDev123!"}'
    $r = Invoke-WebRequest -Uri "$BASE/api/v1/auth/login" -Method POST -ContentType "application/json; charset=utf-8" -Body $body -UseBasicParsing
    $script:token = ($r.Content | ConvertFrom-Json).accessToken
    $script:headers = @{ Authorization = "Bearer $script:token" }
    Write-Host "  Logged in OK" -ForegroundColor Green
}
function Step { param($n, $msg) Write-Host "`n[$n] $msg" -ForegroundColor Cyan }
function OK { param($msg) Write-Host "  [OK] $msg" -ForegroundColor Green }
function FAIL { param($msg) Write-Host "  [FAIL] $msg" -ForegroundColor Red }
function CallApi {
    param([string]$method, [string]$path, [string]$body = $null)
    $params = @{
        Uri = "$BASE$path"
        Method = $method
        Headers = $script:headers
        UseBasicParsing = $true
    }
    if ($body) {
        $params["ContentType"] = "application/json; charset=utf-8"
        $params["Body"] = $body
    }
    try {
        $r = Invoke-WebRequest @params
        return @{ ok = $true; status = $r.StatusCode; data = ($r.Content | ConvertFrom-Json) }
    } catch {
        $code = $_.Exception.Response.StatusCode.value__
        try { $raw = $_.Exception.Response.GetResponseStream() ; $reader = New-Object System.IO.StreamReader($raw) ; $body = $reader.ReadToEnd() } catch { $body = "" }
        return @{ ok = $false; status = $code; data = $body }
    }
}

Write-Host "`n=== SparePart Module E2E Test ===" -ForegroundColor Yellow

Step "1" "Login"
Login

Step "2" "GET /spare-parts (initial list)"
$res = CallApi GET "/api/v1/spare-parts"
if ($res.ok) { OK "Total: $($res.data.Count) spare-parts" } else { FAIL $res.status }

Step "3" "POST /spare-parts (create test LK with low stock)"
$code = "LK-TEST-$((Get-Date).Ticks)"
# SparePart mới PHẢI có stockQuantity=0 (rule mới); dùng threshold=10 để dưới ngưỡng
$body = "{`"partCode`":`"$code`",`"partName`":`"Linh kien test`",`"category`":`"Day dan`",`"unit`":`"Bo`",`"stockQuantity`":0,`"minStockThreshold`":10,`"unitPrice`":150000}"
$res = CallApi POST "/api/v1/spare-parts" $body
if ($res.ok -and $res.data.sparePartId) {
    $script:createdId = $res.data.sparePartId
    OK "Created ID=$script:createdId code=$code belowThreshold=$($res.data.isBelowThreshold)"
} else { FAIL "Status: $($res.status) Body: $($res.data)" }

Step "4" "GET /spare-parts?belowThreshold=true (should include new LK)"
$res = CallApi GET "/api/v1/spare-parts?belowThreshold=true"
$found = $res.data | Where-Object { $_.sparePartId -eq $script:createdId }
if ($found) { OK "Found in below-threshold list" } else { FAIL "NOT in below-threshold list" }

Step "5" "GET /spare-parts?search=<code>"
$res = CallApi GET "/api/v1/spare-parts?search=$code"
$found = $res.data | Where-Object { $_.sparePartId -eq $script:createdId }
if ($found) { OK "Found by search" } else { FAIL "NOT found by search" }

Step "6" "PUT /spare-parts/{id} (update price)"
$body = '{"unitPrice":200000}'
$res = CallApi PUT "/api/v1/spare-parts/$script:createdId" $body
if ($res.ok -and $res.data.unitPrice -eq 200000) { OK "Price updated to 200000" } else { FAIL "Status: $($res.status)" }

Step "7" "DELETE /spare-parts/{id}"
$res = CallApi DELETE "/api/v1/spare-parts/$script:createdId"
if ($res.ok) { OK "Deleted" } else { FAIL "Status: $($res.status)" }

Step "8" "Verify deletion (expect 404)"
$res = CallApi GET "/api/v1/spare-parts/$script:createdId"
if (-not $res.ok -and $res.status -eq 404) { OK "404 Not Found (correct)" } else { FAIL "Status: $($res.status)" }

Write-Host "`n=== API Tests Complete ===" -ForegroundColor Yellow
Write-Host "`nF-2/F-3/F-5 phai test qua UI Frontend:" -ForegroundColor Magenta
Write-Host "  cd frontend/pianobeauty-web ; npm run dev" -ForegroundColor Magenta
Write-Host "  Mo http://localhost:5173" -ForegroundColor Magenta
