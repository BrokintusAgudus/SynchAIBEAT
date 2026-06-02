# ==========================================================================
# SynchroBeat AI - Game Perception Agent Nativo para Windows (PowerShell)
# Este script captura pixels da tela principal em tempo real utilizando .NET GDI+
# e detecta dinamicamente a janela ativa (SIFU, NMS, etc.) e inputs reais (APM).
# ==========================================================================

# Configurações de Conectividade em Nuvem Pública
$serverUrl = "http://localhost:8888"
$userId = "default-user"

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms

# Injeta APIs nativas do Windows para detecção de janela ativa e teclas
$windowCode = @'
using System;
using System.Runtime.InteropServices;

public class Win32 {
    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", SetLastError=true)]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int vKey);
}
'@
Add-Type -TypeDefinition $windowCode -ErrorAction SilentlyContinue

# Coordenada padrão do pixel a monitorar
$pixelX = 150
$pixelY = 1000

Write-Host "======================================================" -ForegroundColor Green
Write-Host "[GPA Windows] Sensor de Tela e Atividade Inicializado!" -ForegroundColor Green
Write-Host "Monitorando coordenadas HUD: X=$pixelX, Y=$pixelY" -ForegroundColor Yellow
Write-Host "Rastreamento de Inputs Reais (APM) Ativado." -ForegroundColor Green
Write-Host "Rastreamento de Janela Ativa Ativado." -ForegroundColor Green
if ($serverUrl) {
    Write-Host "Sincronização Cloud Ativa: $serverUrl (ID: $userId)" -ForegroundColor Cyan
}
Write-Host "Para interromper o sensor, aperte Ctrl+C no terminal." -ForegroundColor Gray
Write-Host "======================================================" -ForegroundColor Green

# Históricos globais para suavização (Média Móvel)
$hpHistory = [System.Collections.Generic.List[double]]::new()

$running = $true

while ($running) {
    # Amostra inputs em um loop de 2 segundos (20 * 100ms) para calcular APM real
    $inputCount = 0
    # Teclas monitoradas: Cliques (1, 2), Movimento (0x57=W, 0x41=A, 0x53=S, 0x44=D), Espaço (0x20)
    $keysToCheck = @(1, 2, 0x57, 0x41, 0x53, 0x44, 0x20)

    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Milliseconds 100
        foreach ($key in $keysToCheck) {
            $state = [Win32]::GetAsyncKeyState($key)
            if (($state -band 0x8000) -or ($state -band 0x0001)) {
                $inputCount++
            }
        }
    }
    
    try {
        # 1. Detecção da Janela e Processo Ativo
        $hwnd = [Win32]::GetForegroundWindow()
        $processId = 0
        [Win32]::GetWindowThreadProcessId($hwnd, [ref]$processId) | Out-Null
        
        $activeProcess = "Unknown"
        $windowTitle = "Unknown"
        
        if ($processId -gt 0) {
            $proc = Get-Process -Id $processId -ErrorAction SilentlyContinue
            if ($proc) {
                $activeProcess = $proc.ProcessName
                $windowTitle = $proc.MainWindowTitle
            }
        }
        
        # Normalização do Processo para consistência
        if ($activeProcess -like "*Sifu*") {
            $activeProcess = "Sifu"
        } elseif ($activeProcess -like "*NMS*" -or $activeProcess -like "*NoMan*") {
            $activeProcess = "NMS"
        }

        # 2. Captura apenas 1 pixel na coordenada desejada do HUD
        $bitmap = New-Object System.Drawing.Bitmap(1, 1)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        $graphics.CopyFromScreen($pixelX, $pixelY, 0, 0, (New-Object System.Drawing.Size(1, 1)))
        $color = $bitmap.GetPixel(0, 0)
        $graphics.Dispose()
        $bitmap.Dispose()
        
        # 3. Lógica de HP Baseada em Cor
        $rawHp = 100.0
        $isDark = ($color.R -lt 50) -and ($color.G -lt 50) -and ($color.B -lt 50)
        $isHighRed = ($color.R -gt 150) -and ($color.G -lt 100)
        
        if ($isDark) {
            $rawHp = 25.0
        } elseif ($isHighRed) {
            $rawHp = 100.0
        } else {
            $rawHp = 75.0
        }
        
        # Filtro de Média Móvel (Suavização de 5 frames / 10 segundos)
        $hpHistory.Add($rawHp)
        if ($hpHistory.Count -gt 5) {
            $hpHistory.RemoveAt(0)
        }
        
        $hpSum = 0
        foreach ($h in $hpHistory) {
            $hpSum += $h
        }
        $hpValue = [Math]::Round($hpSum / $hpHistory.Count, 1)
        
        # 4. Cálculo de APM Real
        # A amostragem durou 2 segundos. Projetamos o APM para 1 minuto (multiplicando por 30)
        # Capamos em 300 APM para evitar leituras de oscilação extremas
        $apm = [Math]::Min($inputCount * 30, 300)
        
        # Detecção básica de Pico de Som baseada na atividade física do jogador
        $audioDb = -35
        if ($apm -gt 100) {
            $audioDb = -12
        }
        if ($hpValue -lt 35) {
            $audioDb = -5
        }
        
        # 5. Consolida a Telemetria em JSON
        $telemetry = @{
            health_percentage = $hpValue
            apm = $apm
            audio_peak_db = $audioDb
            screen_loading_detected = ($activeProcess -eq "Unknown")
            active_process = $activeProcess
            active_window_title = $windowTitle
            timestamp = [double]([DateTimeOffset]::Now.ToUnixTimeSeconds())
        }
        
        $jsonPayload = $telemetry | ConvertTo-Json -Compress
        
        # Imprime o log formatado
        Write-Host "[GPA Sensor] Game: $activeProcess | HP (smoothed): $hpValue% | APM (real): $apm | Telemetry: $jsonPayload" -ForegroundColor Cyan
        
        # Salva o arquivo de forma atômica localmente
        $jsonPayload | Out-File -FilePath "game_telemetry.json.tmp" -Encoding utf8
        Move-Item -Path "game_telemetry.json.tmp" -Destination "game_telemetry.json" -Force -ErrorAction SilentlyContinue
        
        # Envia a telemetria via HTTP POST para o servidor na nuvem
        if ($serverUrl -and $userId) {
            try {
                $postUrl = "$serverUrl/api/telemetry?userId=$userId"
                $headers = @{ "Content-Type" = "application/json" }
                Invoke-RestMethod -Uri $postUrl -Method Post -Body $jsonPayload -Headers $headers -TimeoutSec 3 -ErrorAction SilentlyContinue | Out-Null
            } catch {
                # Silencia falhas temporárias de conexão
            }
        }
        
    } catch {
        Write-Host "[GPA Erro] Falha no loop de monitoramento: $_" -ForegroundColor Red
    }
}
