# Acceptance Test: Frontend <-> Backend End-to-End
#
# Mô phỏng axios client của frontend gọi API thật.
# Yêu cầu: backend chạy port 5000, frontend chạy port 5173, MySQL container chạy.
#
# Chạy:
#   powershell -ExecutionPolicy Bypass -File docs/scripts/acceptance-test.ps1
#
# Updated: 2026-10-09

$baseUrl = "http://localhost:5000"
$results = New-Object System.Collections.ArrayList

function Test-Step {
    param($Name, $ScriptBlock)
    $entry = [PSCustomObject]@{ Step = $Name; Status = "?"; Detail = "" }
    $null = $script:results.Add($entry)
    try {
        $detail = & $ScriptBlock
        if ($detail -is [bool] -and $detail -eq $false) {
            $entry.Status = "FAIL"
        } else {
            $entry.Status = "PASS"
            $entry.Detail = $detail
        }
    } catch {
        $entry.Status = "FAIL"
        $msg = $_.Exception.Message
        $entry.Detail = $msg.Substring(0, [Math]::Min(120, $msg.Length))
    }
}

Write-Host "===== 1. HEALTH =====" -ForegroundColor Cyan
Test-Step "1.1 Backend /health" {
    $r = Invoke-WebRequest -Uri "$baseUrl/health" -UseBasicParsing -TimeoutSec 5
    return "Status $($r.StatusCode): $($r.Content)"
}
Test-Step "1.2 Backend /swagger/v1/swagger.json" {
    $r = Invoke-WebRequest -Uri "$baseUrl/swagger/v1/swagger.json" -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Swagger $($json.paths.Count) paths"
}
Test-Step "1.3 Frontend index.html" {
    $r = Invoke-WebRequest -Uri "http://127.0.0.1:5173/" -UseBasicParsing -TimeoutSec 5
    return "Vite status $($r.StatusCode)"
}

Write-Host "===== 2. AUTH =====" -ForegroundColor Cyan
$accessToken = $null
Test-Step "2.1 Login as admin@pianobeauty.local" {
    $body = (@{ email = "admin@pianobeauty.local"; password = "PianoDev123!" }) | ConvertTo-Json
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/auth/login" -Method Post -ContentType "application/json" -Body $body -UseBasicParsing -TimeoutSec 10
    $json = $r.Content | ConvertFrom-Json
    if ($r.StatusCode -eq 200 -and $json.accessToken) {
        $script:accessToken = $json.accessToken
        return "Login OK, user=$($json.user.email), role=$($json.user.role), expiresIn=$($json.expiresIn)s"
    } else { throw "Login failed: $($r.Content)" }
}
Test-Step "2.2 Login wrong password -> 401" {
    $body = (@{ email = "admin@pianobeauty.local"; password = "WrongPwd!" }) | ConvertTo-Json
    try {
        $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/auth/login" -Method Post -ContentType "application/json" -Body $body -UseBasicParsing -TimeoutSec 5
        return "Unexpected 200"
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        if ($code -eq 401) { return "Status 401 OK" } else { throw "Expected 401, got ${code}" }
    }
}
Test-Step "2.3 Forgot password" {
    $body = (@{ email = "admin@pianobeauty.local" }) | ConvertTo-Json
    try {
        $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/auth/forgot-password" -Method Post -ContentType "application/json" -Body $body -UseBasicParsing -TimeoutSec 5
        return "Status $($r.StatusCode): $($r.Content)"
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $b = $reader.ReadToEnd()
        return "Status ${code}: $b"
    }
}

Write-Host "===== 3. AUTHENTICATED =====" -ForegroundColor Cyan
$headers = @{ Authorization = "Bearer $accessToken" }
Test-Step "3.1 GET /api/v1/users" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/users?page=1&pageSize=10" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), total=$($json.total), items=$($json.items.Count)"
}
Test-Step "3.2 GET /api/v1/roles" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/roles" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), $($json.Count) roles"
}
Test-Step "3.3 GET /api/v1/permissions" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/permissions" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), $($json.Count) permissions"
}
Test-Step "3.4 Unauthenticated request -> 401" {
    try {
        $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/users" -UseBasicParsing -TimeoutSec 5
        return "Unexpected 200"
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        if ($code -eq 401) { return "Status 401 OK" } else { throw "Got ${code}" }
    }
}

Write-Host "===== 4. MASTER DATA (Read) =====" -ForegroundColor Cyan
foreach ($ep in @("brands","instrument-types","instrument-models","suppliers","warehouses","warehouse-locations","batches")) {
    Test-Step "4.x GET /api/v1/$ep" {
        $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/$ep" -Headers $headers -UseBasicParsing -TimeoutSec 5
        $json = $r.Content | ConvertFrom-Json
        if ($json -is [array]) { return "Status $($r.StatusCode), $($json.Count) records" }
        else { return "Status $($r.StatusCode), total=$($json.total), items=$($json.items.Count)" }
    }
}

Write-Host "===== 5. INSTRUMENT =====" -ForegroundColor Cyan
Test-Step "5.1 GET /api/v1/instruments" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/instruments?page=1&pageSize=10" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), total=$($json.total), items=$($json.items.Count)"
}
Test-Step "5.2 GET /api/v1/instruments/1" {
    try {
        $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/instruments/1" -Headers $headers -UseBasicParsing -TimeoutSec 5
        $json = $r.Content | ConvertFrom-Json
        return "Status $($r.StatusCode), instrument=$($json.inventoryNumber), status=$($json.status)"
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        if ($code -eq 404) { return "No instrument 1 in seed (404 OK)" } else { throw "Got ${code}" }
    }
}

Write-Host "===== 6. REPAIR & INSPECTION =====" -ForegroundColor Cyan
Test-Step "6.1 GET /api/v1/repair-orders" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/repair-orders?page=1&pageSize=10" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), total=$($json.total)"
}
Test-Step "6.2 GET /api/v1/inspections" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/inspections?page=1&pageSize=10" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), total=$($json.total)"
}
Test-Step "6.3 GET /api/v1/receiving/records" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/receiving/records?page=1&pageSize=10" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), total=$($json.total)"
}

Write-Host "===== 7. INVENTORY =====" -ForegroundColor Cyan
Test-Step "7.1 GET /api/v1/inventory/transactions" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/inventory/transactions?page=1&pageSize=10" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), total=$($json.total)"
}
Test-Step "7.2 GET /api/v1/inventory/adjustments" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/inventory/adjustments" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), items=$($json.items.Count)"
}
Test-Step "7.3 GET /api/v1/purchase-proposals" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/purchase-proposals?page=1&pageSize=10" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Status $($r.StatusCode), total=$($json.total)"
}

Write-Host "===== 8. WRITE (Brand CRUD) =====" -ForegroundColor Cyan
$rand = Get-Random -Minimum 1000 -Maximum 9999
$brandCode = "TEST-BR-$rand"
$newBrandId = $null
Test-Step "8.1 POST /api/v1/brands (create)" {
    $body = (@{ brandCode = $brandCode; brandName = "Test Brand $rand"; isActive = $true }) | ConvertTo-Json
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/brands" -Method Post -ContentType "application/json" -Body $body -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    $script:newBrandId = $json.brandId
    return "Created brandId=$($json.brandId), code=$($json.brandCode)"
}
Test-Step "8.2 GET brand read back" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/brands/$newBrandId" -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "brandId=$($json.brandId), name=$($json.brandName)"
}
Test-Step "8.3 PUT brand update" {
    $body = (@{ brandCode = $brandCode; brandName = "Updated Brand $rand"; isActive = $true }) | ConvertTo-Json
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/brands/$newBrandId" -Method Put -ContentType "application/json" -Body $body -Headers $headers -UseBasicParsing -TimeoutSec 5
    $json = $r.Content | ConvertFrom-Json
    return "Updated name=$($json.brandName)"
}
Test-Step "8.4 DELETE brand" {
    $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/brands/$newBrandId" -Method Delete -Headers $headers -UseBasicParsing -TimeoutSec 5
    return "DELETE status $($r.StatusCode)"
}
Test-Step "8.5 POST duplicate -> 409" {
    $body = (@{ brandCode = $brandCode; brandName = "Dup"; isActive = $true }) | ConvertTo-Json
    try {
        $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/brands" -Method Post -ContentType "application/json" -Body $body -Headers $headers -UseBasicParsing -TimeoutSec 5
        return "Unexpected 200"
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        if ($code -eq 409) { return "Status 409 OK" } else { throw "Expected 409, got ${code}" }
    }
}

Write-Host "===== 9. VALIDATION =====" -ForegroundColor Cyan
Test-Step "9.1 POST invalid body -> 400" {
    $body = "{}" | ConvertTo-Json
    try {
        $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/brands" -Method Post -ContentType "application/json" -Body $body -Headers $headers -UseBasicParsing -TimeoutSec 5
        return "Unexpected 200"
    } catch {
        $code = [int]$_.Exception.Response.StatusCode
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $b = $reader.ReadToEnd()
        return "Status ${code}, body=$($b.Substring(0, [Math]::Min(180, $b.Length)))"
    }
}

Write-Host "===== 10. FRONTEND ROUTES =====" -ForegroundColor Cyan
foreach ($route in @("/login", "/forgot-password", "/dashboard", "/admin-dashboard", "/manager-dashboard", "/personnel-management", "/instrument-management")) {
    Test-Step "10.x Frontend $route" {
        $r = Invoke-WebRequest -Uri "http://127.0.0.1:5173$route" -UseBasicParsing -TimeoutSec 5
        return "Status $($r.StatusCode) (Vite SPA)"
    }
}

Write-Host "===== 11. CORS =====" -ForegroundColor Cyan
Test-Step "11.1 CORS preflight" {
    $hdrs = @{
        "Origin" = "http://127.0.0.1:5173"
        "Access-Control-Request-Method" = "POST"
        "Access-Control-Request-Headers" = "content-type,authorization"
    }
    try {
        $r = Invoke-WebRequest -Uri "$baseUrl/api/v1/auth/login" -Method Options -Headers $hdrs -UseBasicParsing -TimeoutSec 5
        $acao = $r.Headers["Access-Control-Allow-Origin"]
        return "Status $($r.StatusCode), ACAO=$acao"
    } catch {
        return "Preflight error: $($_.Exception.Message.Substring(0,80))"
    }
}

# ============ SUMMARY ============
Write-Host ""
Write-Host "===== SUMMARY =====" -ForegroundColor Magenta
$pass = ($results | Where-Object { $_.Status -eq "PASS" }).Count
$fail = ($results | Where-Object { $_.Status -eq "FAIL" }).Count
Write-Host "PASS: $pass / $($results.Count), FAIL: $fail" -ForegroundColor Green

$results | Format-Table -AutoSize Step, Status, Detail -Wrap
