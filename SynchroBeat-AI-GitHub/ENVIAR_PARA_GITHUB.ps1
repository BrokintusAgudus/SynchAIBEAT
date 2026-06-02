# ==========================================================================
# SynchroBeat AI - Assistente de Envio Automático para GitHub
# Este script tenta enviar automaticamente seus arquivos locais para o GitHub.
# ==========================================================================

$repoUrl = "https://github.com/BrokintusAgudus/SynchAIBEAT.git"
$destDir = "$([Environment]::GetFolderPath("Desktop"))\SynchroBeat-AI-GitHub"

cd $destDir

Write-Host "======================================================" -ForegroundColor Green
Write-Host "[SynchroBeat] Iniciando Envio Automático para o GitHub" -ForegroundColor Green
Write-Host "Repositório: $repoUrl" -ForegroundColor Gray
Write-Host "======================================================" -ForegroundColor Green

# 1. Verifica se o Git está instalado
$gitCheck = Get-Command git -ErrorAction SilentlyContinue
if (-not $gitCheck) {
    # Tenta buscar em caminhos comuns do Git
    $commonPaths = @(
        "C:\Program Files\Git\cmd\git.exe",
        "C:\Program Files (x86)\Git\cmd\git.exe",
        "$env:USERPROFILE\AppData\Local\Programs\Git\cmd\git.exe"
    )
    $gitPath = $null
    foreach ($path in $commonPaths) {
        if (Test-Path $path) {
            $gitPath = $path
            break
        }
    }
} else {
    $gitPath = "git"
}

if (-not $gitPath) {
    Write-Host "`n[Aviso] Git não localizado no seu computador." -ForegroundColor Yellow
    Write-Host "Não se preocupe! Você pode enviar os arquivos arrastando e soltando pelo navegador." -ForegroundColor White
    Write-Host "Acesse o link direto de upload do seu repositório:" -ForegroundColor Cyan
    Write-Host "https://github.com/BrokintusAgudus/SynchAIBEAT/upload/main" -ForegroundColor Green
    Write-Host "`nBasta arrastar todos os arquivos da pasta 'SynchroBeat-AI-GitHub' para essa página!" -ForegroundColor White
    Write-Host "Pressione qualquer tecla para abrir a página de upload..." -ForegroundColor Gray
    Read-Host | Out-Null
    Start-Process "https://github.com/BrokintusAgudus/SynchAIBEAT/upload/main"
    exit
}

# 2. Inicializa o Git se necessário e realiza o envio
try {
    Write-Host "Executando comandos do Git..." -ForegroundColor Yellow
    
    if (-not (Test-Path .git)) {
        & $gitPath init
    }
    
    & $gitPath remote remove origin 2>$null
    & $gitPath remote add origin $repoUrl
    & $gitPath branch -M main
    
    & $gitPath add .
    & $gitPath commit -m "Initial commit - SynchroBeat AI v1.3.0"
    
    Write-Host "`n[Atenção] O Git solicitará a sua autenticação do GitHub na tela a seguir." -ForegroundColor Yellow
    & $gitPath push -u origin main
    
    Write-Host "`n======================================================" -ForegroundColor Green
    Write-Host "[Sucesso] Projeto enviado com sucesso para o GitHub!" -ForegroundColor Green
    Write-Host "Link: https://github.com/BrokintusAgudus/SynchAIBEAT" -ForegroundColor Cyan
    Write-Host "======================================================" -ForegroundColor Green
} catch {
    Write-Host "`n[Erro] Falha ao enviar via linha de comando: $_" -ForegroundColor Red
    Write-Host "Use a alternativa de arrastar e soltar pelo link de upload:" -ForegroundColor Yellow
    Write-Host "https://github.com/BrokintusAgudus/SynchAIBEAT/upload/main" -ForegroundColor Cyan
    Read-Host "Pressione qualquer tecla para abrir o link..." | Out-Null
    Start-Process "https://github.com/BrokintusAgudus/SynchAIBEAT/upload/main"
}
