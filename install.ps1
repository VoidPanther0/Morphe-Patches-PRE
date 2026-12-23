# Installs this AI workspace into another project.
# Usage: .\install.ps1 -Target C:\path\to\project
[CmdletBinding()]
param(
    [string]$Target = "."
)

$ErrorActionPreference = "Stop"
$Source = $PSScriptRoot
if (-not [System.IO.Path]::IsPathRooted($Target)) {
    $Target = Join-Path (Get-Location) $Target
}
$Target = [System.IO.Path]::GetFullPath($Target)
if (-not (Test-Path -LiteralPath $Target)) {
    New-Item -ItemType Directory -Path $Target | Out-Null
}
$Target = (Resolve-Path -LiteralPath $Target).Path
if ($Target -ne $Source -and $Target.StartsWith($Source + [System.IO.Path]::DirectorySeparatorChar)) {
    throw "Target must be outside the source repository: $Target"
}

function Copy-Tree {
    param([string]$From, [string]$To)
    New-Item -ItemType Directory -Path $To -Force | Out-Null
    Copy-Item -Path (Join-Path $From "*") -Destination $To -Recurse -Force
}

if ($Target -ne $Source) {
    Get-ChildItem -LiteralPath $Source -Force |
        Where-Object { $_.Name -notin @(".git", "README.md") } |
        ForEach-Object {
            $dest = Join-Path $Target $_.Name
            if ($_.PSIsContainer) {
                Copy-Tree -From $_.FullName -To $dest
            } else {
                Copy-Item -LiteralPath $_.FullName -Destination $dest -Force
            }
        }
}

# .agents is the workspace. OpenCode only reads .opencode, and Claude Code
# reads .claude, so the same agents and skills are mirrored there.
$skillSource = Join-Path $Source ".agents/skills"
if (Test-Path -LiteralPath $skillSource) {
    foreach ($skill in Get-ChildItem -LiteralPath $skillSource -Directory) {
        foreach ($root in @(".opencode/skills", ".claude/skills")) {
            $dest = Join-Path (Join-Path $Target $root) $skill.Name
            Copy-Tree -From $skill.FullName -To $dest
        }
    }
}

# Claude Code subagents need a name in frontmatter; OpenCode adapters do not.
$agentSource = Join-Path $Source ".agents/agents"
if (Test-Path -LiteralPath $agentSource) {
    Copy-Tree -From $agentSource -To (Join-Path $Target ".opencode/agents")

    $claudeAgents = Join-Path $Target ".claude/agents"
    New-Item -ItemType Directory -Path $claudeAgents -Force | Out-Null
    foreach ($file in Get-ChildItem -LiteralPath $agentSource -File -Filter "*.md") {
        $text = Get-Content -LiteralPath $file.FullName -Raw
        $match = [regex]::Match($text, "(?s)^---\r?\n(.*?)\r?\n---\r?\n?(.*)$")
        if (-not $match.Success) { continue }
        $front = $match.Groups[1].Value
        $body = $match.Groups[2].Value
        $description = ([regex]::Match($front, "(?m)^description:\s*(.+)$")).Groups[1].Value
        $name = [System.IO.Path]::GetFileNameWithoutExtension($file.Name)
        $content = "---`nname: $name`ndescription: $description`n---`n`n$body"
        $out = Join-Path $claudeAgents $file.Name
        [System.IO.File]::WriteAllText($out, $content, (New-Object System.Text.UTF8Encoding($false)))
    }
}

Write-Host "Installed into $Target"
Write-Host "  .ai, .agents, AGENTS.md, CLAUDE.md, GEMINI.md"
Write-Host "  .opencode/agents, .opencode/skills (OpenCode)"
Write-Host "  .claude/agents, .claude/skills (Claude Code)"
