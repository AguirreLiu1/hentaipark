# publish.ps1 — 索引生成 → 校验 → 提交 → 推送 → 打 tag → 清 CDN 缓存 → 线上校验
#
# 用法：
#   pwsh tools/publish.ps1                       # 提交推送并刷新 @main 缓存
#   pwsh tools/publish.ps1 -Tag v1.0.1           # 同时打 tag 并推送 tag
#   pwsh tools/publish.ps1 -Message "add xxx"    # 自定义提交信息
#   pwsh tools/publish.ps1 -Repo other/repo -Branch main
#
# 首次运行会由 Git Credential Manager 弹浏览器要求登录 GitHub，之后凭据会被缓存。

[CmdletBinding()]
param(
    [string]$Repo = 'AguirreLiu1/hentaipark',
    [string]$Branch = 'main',
    [string]$Tag,
    [string]$Message = 'update sources',
    [string]$Remote = 'origin'
)

$ErrorActionPreference = 'Stop'

function Get-Tool([string]$name, [string[]]$candidates) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
    throw "找不到 $name，请先安装"
}

$git  = Get-Tool 'git'  @('C:\Program Files\Git\cmd\git.exe')
$node = Get-Tool 'node' @('C:\Program Files\nodejs\node.exe')

# 必须在本仓库根目录执行
$root = & $git rev-parse --show-toplevel
Set-Location $root
Write-Host "仓库根目录：$root"

# 1. 重算索引
Write-Host "`n[1/7] 重算 index.json"
& $node tools/make-index.mjs
if ($LASTEXITCODE -ne 0) { throw 'make-index.mjs 失败' }

# 2. 静态校验
Write-Host "`n[2/7] 静态校验"
& $node tools/verify.mjs
if ($LASTEXITCODE -ne 0) { throw '静态校验失败，已中止推送' }

# 3. 提交
Write-Host "`n[3/7] 提交"
& $git add -A
$dirty = & $git status --porcelain
if ($dirty) {
    & $git commit -m $Message | Out-Host
} else {
    Write-Host '工作区无改动，跳过提交'
}

# 4. 推送
Write-Host "`n[4/7] 推送 $Remote/$Branch"
& $git push $Remote $Branch
if ($LASTEXITCODE -ne 0) { throw '推送失败（首次需在弹出的窗口登录 GitHub）' }

# 5. 打 tag
if ($Tag) {
    Write-Host "`n[5/7] 打 tag $Tag"
    & $git tag -f $Tag
    & $git push -f $Remote $Tag
    if ($LASTEXITCODE -ne 0) { throw '推送 tag 失败' }
} else {
    Write-Host "`n[5/7] 未指定 -Tag，跳过"
}

# 6. 清 CDN 缓存
Write-Host "`n[6/7] 清除 jsDelivr 缓存"
$targets = @('index.json')
$index = Get-Content (Join-Path $root 'index.json') -Raw | ConvertFrom-Json
foreach ($s in $index.sources) { $targets += $s.file }

foreach ($t in $targets) {
    $url = "https://purge.jsdelivr.net/gh/$Repo@$Branch/$t"
    try {
        $res = Invoke-RestMethod $url -TimeoutSec 30
        $status = ($res.PSObject.Properties | ForEach-Object { $_.Name }) -join ','
        Write-Host "  purge $t -> $status"
    } catch {
        Write-Warning "  purge $t 失败：$($_.Exception.Message)"
    }
}

# 7. 线上校验
$ref = if ($Tag) { $Tag } else { $Branch }
Write-Host "`n[7/7] 线上校验 @$ref"
& $node tools/verify.mjs --live "--base=https://cdn.jsdelivr.net/gh/$Repo@$ref/"
if ($LASTEXITCODE -ne 0) {
    Write-Warning '线上校验未通过，通常是缓存未生效，等 1-2 分钟后重跑第 7 步'
}

Write-Host "`n完成。App 内导入地址："
Write-Host "  https://cdn.jsdelivr.net/gh/$Repo@$ref/index.json"
