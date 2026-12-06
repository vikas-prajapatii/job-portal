$baseDir = "c:\Users\vikas prajapati\Downloads\job-portal-main\job-portal-main"
$env:JAVA_HOME = "C:\Users\vikas prajapati\.jdks\temurin-21.0.11"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

function Start-ServiceProcess {
    param (
        [string]$Title,
        [string]$Directory,
        [string]$Command
    )
    Write-Host "Starting $Title..." -ForegroundColor Yellow
    $envLoader = "for /f `"usebackq tokens=1,* delims==`" %A in (`"$baseDir\docker\.env`") do set `"%A=%B`""
    $fullCmd = "cmd.exe /k `"title $Title && $envLoader && cd /d `"$Directory`" && $Command`""
    Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $fullCmd } | Out-Null
}

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "   Starting Noir Job Portal Microservices & Frontend    " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

# 1. Eureka Registry (port 8761)
if (-not (Get-NetTCPConnection -LocalPort 8761 -ErrorAction SilentlyContinue)) {
    Write-Host "[1/12] Starting Eureka Service Registry (8761)..." -ForegroundColor Yellow
    Start-ServiceProcess -Title "Eureka Registry (8761)" -Directory "$baseDir\backend\cloud\job-portal-service-registry" -Command "mvnw.cmd spring-boot:run"
    Start-Sleep -Seconds 10
} else {
    Write-Host "[1/12] Eureka Registry (8761) is already running." -ForegroundColor Green
}

# 2. Config Server (port 8888)
Write-Host "[2/12] Starting Config Server (8888)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "Config Server (8888)" -Directory "$baseDir\backend\cloud\job-portal-config-server" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 8

# 3. API Gateway (port 5000)
Write-Host "[3/12] Starting API Gateway (5000)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "API Gateway (5000)" -Directory "$baseDir\backend\cloud\job-portal-api-gateway" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 5

# 4. User Service (port 5001)
Write-Host "[4/12] Starting User Service (5001)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "User Service (5001)" -Directory "$baseDir\backend\services\job-portal-user-service" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 3

# 5. Company Service (port 5002)
Write-Host "[5/12] Starting Company Service (5002)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "Company Service (5002)" -Directory "$baseDir\backend\services\job-portal-company-service" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 3

# 6. Job Service (port 5003)
Write-Host "[6/12] Starting Job Service (5003)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "Job Service (5003)" -Directory "$baseDir\backend\services\job-portal-job-service" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 3

# 7. Resume Service (port 5004)
Write-Host "[7/12] Starting Resume Service (5004)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "Resume Service (5004)" -Directory "$baseDir\backend\services\job-portal-resume-service" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 3

# 8. Application Service (port 5005)
Write-Host "[8/12] Starting Application Service (5005)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "Application Service (5005)" -Directory "$baseDir\backend\services\job-portal-application-service" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 3

# 9. Preference Service (port 5006)
Write-Host "[9/12] Starting Preference Service (5006)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "Preference Service (5006)" -Directory "$baseDir\backend\services\job-portal-preference-service" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 3

# 10. Notification Service (port 5008)
Write-Host "[10/12] Starting Notification Service (5008)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "Notification Service (5008)" -Directory "$baseDir\backend\services\job-portal-notification-service" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 3

# 11. AI Service (port 6000)
Write-Host "[11/12] Starting AI Service (6000)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "AI Service (6000)" -Directory "$baseDir\backend\services\job-portal-ai-service" -Command "mvnw.cmd spring-boot:run"
Start-Sleep -Seconds 3

# 12. Frontend (port 5173)
Write-Host "[12/12] Starting React Frontend (5173)..." -ForegroundColor Yellow
Start-ServiceProcess -Title "React Frontend (5173)" -Directory "$baseDir\frontend" -Command "npm.cmd run dev"
Start-Sleep -Seconds 2

Write-Host "========================================================" -ForegroundColor Green
Write-Host " All services have been launched successfully!          " -ForegroundColor Green
Write-Host " - Frontend:         http://localhost:5173             " -ForegroundColor Green
Write-Host " - Eureka Dashboard: http://localhost:8761             " -ForegroundColor Green
Write-Host " - Config Server:    http://localhost:8888             " -ForegroundColor Green
Write-Host " - API Gateway:      http://localhost:5000             " -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green
