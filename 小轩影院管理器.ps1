# 小轩影院 - 服务管理器
# 可直接运行此脚本，或用 ps2exe 编译为 exe

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$script:serverDir = Join-Path (Split-Path $PSCommandPath -Parent) "server"
$script:serverUrl = "http://localhost:3456"
$script:frontendUrl = "http://localhost:3456"
$script:process = $null

# ─── 创建窗体 ───
$form = New-Object System.Windows.Forms.Form
$form.Text = "小轩影院 - 服务管理器"
$form.Size = New-Object System.Drawing.Size(420, 320)
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedSingle"
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(10, 10, 10)
$form.ForeColor = [System.Drawing.Color]::WhiteSmoke
$form.Font = New-Object System.Drawing.Font("Microsoft YaHei UI", 10)

# ─── Logo ───
$logo = New-Object System.Windows.Forms.Label
$logo.Text = "🎬 小轩影院"
$logo.Font = New-Object System.Drawing.Font("Microsoft YaHei UI", 18, [System.Drawing.FontStyle]::Bold)
$logo.ForeColor = [System.Drawing.Color]::FromArgb(0, 161, 214)
$logo.Size = New-Object System.Drawing.Size(380, 40)
$logo.Location = New-Object System.Drawing.Point(20, 15)
$logo.TextAlign = "MiddleCenter"
$form.Controls.Add($logo)

# ─── 状态指示 ───
$statusLabel = New-Object System.Windows.Forms.Label
$statusLabel.Text = "● 检查中..."
$statusLabel.Font = New-Object System.Drawing.Font("Microsoft YaHei UI", 11)
$statusLabel.Size = New-Object System.Drawing.Size(380, 30)
$statusLabel.Location = New-Object System.Drawing.Point(20, 60)
$statusLabel.TextAlign = "MiddleCenter"
$form.Controls.Add($statusLabel)

# ─── 进度条 ───
$progressBar = New-Object System.Windows.Forms.ProgressBar
$progressBar.Size = New-Object System.Drawing.Size(380, 6)
$progressBar.Location = New-Object System.Drawing.Point(20, 95)
$progressBar.Style = "Continuous"
$progressBar.ForeColor = [System.Drawing.Color]::FromArgb(0, 161, 214)
$progressBar.Visible = $false
$form.Controls.Add($progressBar)

# ─── 按钮样式 ───
function New-RoundButton($text, $x, $y, $w, $h, $bgColor) {
    $btn = New-Object System.Windows.Forms.Button
    $btn.Text = $text
    $btn.Size = New-Object System.Drawing.Size($w, $h)
    $btn.Location = New-Object System.Drawing.Point($x, $y)
    $btn.FlatStyle = "Flat"
    $btn.FlatAppearance.BorderSize = 1
    $btn.BackColor = $bgColor
    $btn.ForeColor = [System.Drawing.Color]::White
    $btn.Font = New-Object System.Drawing.Font("Microsoft YaHei UI", 10, [System.Drawing.FontStyle]::Bold)
    $btn.Cursor = "Hand"
    $btn.FlatAppearance.BorderColor = $bgColor
    return $btn
}

# ─── 启动按钮 ───
$startBtn = New-RoundButton "▶ 启动服务" 20 115 380 38 ([System.Drawing.Color]::FromArgb(0, 161, 214))
$startBtn.Add_Click({
    $startBtn.Enabled = $false
    Start-Service
})
$form.Controls.Add($startBtn)

# ─── 重启按钮 ───
$restartBtn = New-RoundButton "🔄 重启服务" 20 160 185 38 ([System.Drawing.Color]::FromArgb(255, 145, 0))
$restartBtn.Add_Click({
    $restartBtn.Enabled = $false
    Restart-Service
})
$form.Controls.Add($restartBtn)

# ─── 关闭按钮 ───
$stopBtn = New-RoundButton "⏹ 关闭服务" 215 160 185 38 ([System.Drawing.Color]::FromArgb(229, 57, 53))
$stopBtn.Add_Click({
    Stop-Service
})
$form.Controls.Add($stopBtn)

# ─── 打开页面按钮 ───
$openBtn = New-RoundButton "🌐 打开浏览器" 20 205 380 38 ([System.Drawing.Color]::FromArgb(52, 199, 89))
$openBtn.Add_Click({
    Start-Process $script:frontendUrl
})
$form.Controls.Add($openBtn)

# ─── 底部信息 ───
$footer = New-Object System.Windows.Forms.Label
$footer.Text = "端口: 3456  |  目录: $($script:serverDir)"
$footer.Font = New-Object System.Drawing.Font("Microsoft YaHei UI", 8)
$footer.ForeColor = [System.Drawing.Color]::Gray
$footer.Size = New-Object System.Drawing.Size(380, 20)
$footer.Location = New-Object System.Drawing.Point(20, 255)
$footer.TextAlign = "MiddleCenter"
$form.Controls.Add($footer)

# ─── 定时器 ───
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 3000
$timer.Add_Tick({
    Update-Status
})
$timer.Start()

# ─── 函数 ───
function Update-Status {
    try {
        $req = [System.Net.WebRequest]::Create("$script:serverUrl/api/health")
        $req.Timeout = 2000
        $resp = $req.GetResponse()
        $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $body = $reader.ReadToEnd()
        $reader.Close()
        $resp.Close()
        $statusLabel.Text = "● 运行中"
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(0, 200, 83)
    } catch {
        $statusLabel.Text = "● 已停止"
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(229, 57, 53)
    }
}

function Start-Service {
    $progressBar.Visible = $true
    $progressBar.Value = 30
    $statusLabel.Text = "正在启动..."
    $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(255, 145, 0)

    try {
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = "node"
        $psi.Arguments = "src/index.js"
        $psi.WorkingDirectory = $script:serverDir
        $psi.RedirectStandardOutput = $true
        $psi.RedirectStandardError = $true
        $psi.UseShellExecute = $false
        $psi.CreateNoWindow = $true
        $script:process = [System.Diagnostics.Process]::Start($psi)

        $progressBar.Value = 70
        Start-Sleep -Seconds 2
        $progressBar.Value = 100
        Start-Sleep -Milliseconds 500

        Update-Status
        $progressBar.Visible = $false
    } catch {
        $statusLabel.Text = "启动失败: $_"
        $statusLabel.ForeColor = [System.Drawing.Color]::Red
        $progressBar.Visible = $false
    }
    $startBtn.Enabled = $true
}

function Stop-Service {
    $statusLabel.Text = "正在关闭..."
    $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(255, 145, 0)

    # Try graceful shutdown via API
    try {
        $req = [System.Net.WebRequest]::Create("$script:serverUrl/api/health")
        $req.Timeout = 1000
        $req.GetResponse()
        # Kill by port
        $portProc = netstat -ano | findstr ":3456 " | findstr LISTEN
        if ($portProc) {
            $pidStr = ($portProc -split '\s+')[-1]
            if ($pidStr -match '\d+') {
                Stop-Process -Id ([int]$pidStr) -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {
        # Already stopped
    }

    # Also kill any node process in server dir
    if ($script:process -and !$script:process.HasExited) {
        $script:process.Kill()
        $script:process.Dispose()
        $script:process = $null
    }

    Start-Sleep -Milliseconds 500
    Update-Status
}

function Restart-Service {
    Stop-Service
    Start-Sleep -Seconds 1
    Start-Service
    $restartBtn.Enabled = $true
}

# ─── 初始状态 ───
Update-Status

# ─── 显示 ───
$form.ShowDialog() | Out-Null
$timer.Stop()
