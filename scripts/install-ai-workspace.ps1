# Installs this AI workspace (.ai, .opencode, agent instructions) into a
# Morphe patches template checkout.
#
# Run from the template folder:
#   irm https://raw.githubusercontent.com/VoidPanther0/Morphe-Patches-PRE/main/scripts/install-ai-workspace.ps1 | iex
param(
    [string]$Target = ".",
    [string]$SourcePath = ""
)

$ErrorActionPreference = "Stop"
$repo = "https://github.com/VoidPanther0/Morphe-Patches-PRE.git"
$items = @(".ai", ".opencode", "scripts", "AGENTS.md", "CLAUDE.md", "GEMINI.md")

$targetPath = (Resolve-Path -LiteralPath $Target).Path
if (-not (Test-Path -LiteralPath (Join-Path $targetPath "settings.gradle.kts"))) {
    throw "'$targetPath' is not a Morphe patches template checkout (settings.gradle.kts missing)."
}

$temp = $null
try {
    if ($SourcePath) {
        $source = (Resolve-Path -LiteralPath $SourcePath).Path
    } else {
        if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
            throw "git is required but was not found in PATH."
        }
        $temp = Join-Path ([IO.Path]::GetTempPath()) ("morphe-ai-" + [guid]::NewGuid().ToString("N"))
        git clone --depth 1 --quiet $repo $temp
        if ($LASTEXITCODE -ne 0) { throw "git clone failed for $repo" }
        $source = $temp
    }

    foreach ($item in $items) {
        $sourceItem = Join-Path $source $item
        if (Test-Path -LiteralPath $sourceItem) {
            Copy-Item -LiteralPath $sourceItem -Destination $targetPath -Recurse -Force
        }
    }
    Write-Host "AI workspace installed in $targetPath"
    Write-Host "Skills: .opencode/skills - load them with the skill tool in OpenCode."
} finally {
    if ($temp -and (Test-Path -LiteralPath $temp)) {
        Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
    }
}
