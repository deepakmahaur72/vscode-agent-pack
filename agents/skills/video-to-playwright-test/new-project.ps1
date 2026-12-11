<#
.SYNOPSIS
  Scaffolds a new Playwright project (standard structure) from templates\.

.DESCRIPTION
  Creates:
    <Target>\README.md, <Repo>.code-workspace
    <Target>\playwright\  package.json, tsconfig.json, playwright.config.ts, .env (+ .env.example), .gitignore,
                          .vscode\mcp.json, .auth\, pages\helpers.ts, tests\auth.setup.ts, tests\<Name>Scenarios.spec.ts,
                          tests\recordings\, tests\downloads\, test-data\
  Replaces the tokens {{NAME}} {{NAME_LOWER}} {{ENV}} {{COMPANY}} {{BASEURL}} {{REPO}} in file names and contents.
  Never writes credentials: USER_NAME / PASSWORD stay empty in .env.

.PARAMETER Target   Repo root folder to create, e.g. D:\Repos\Playwright_Contoso (must not contain a playwright folder yet).
.PARAMETER Name     Project name without spaces, e.g. Contoso (used in project/spec names).
.PARAMETER Company  BC company name used in ?company=...
.PARAMETER BaseUrl  Environment URL, e.g. https://businesscentral.dynamics.com/<tenant>/<environment>
.PARAMETER Env      Environment label, default Sandbox (projects: setup<Env> and <Name><Env>).
.PARAMETER Install  Also run npm install and npx playwright install chromium.

.EXAMPLE
  powershell -File new-project.ps1 -Target D:\Repos\Playwright_Contoso -Name Contoso -Company "Contoso Ltd" -BaseUrl https://businesscentral.dynamics.com/<tenant>/<env> -Install
#>
param(
    [Parameter(Mandatory = $true)][string]$Target,
    [Parameter(Mandatory = $true)][string]$Name,
    [Parameter(Mandatory = $true)][string]$Company,
    [Parameter(Mandatory = $true)][string]$BaseUrl,
    [string]$Env = 'Sandbox',
    [switch]$Install
)
$ErrorActionPreference = 'Stop'
$skillDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectTemplate = Join-Path $skillDir 'templates\project'
$repoTemplate = Join-Path $skillDir 'templates\repo'
if ($Name -notmatch '^[A-Za-z][A-Za-z0-9_]*$') { throw "Name must be letters/digits/underscore only (got '$Name')." }
$repoName = Split-Path -Leaf $Target
$projectDir = Join-Path $Target 'playwright'
if (Test-Path $projectDir) { throw "$projectDir already exists. Refusing to overwrite." }

$tokens = @{
    '{{NAME}}'       = $Name
    '{{NAME_LOWER}}' = $Name.ToLower()
    '{{ENV}}'        = $Env
    '{{COMPANY}}'    = $Company
    '{{BASEURL}}'    = $BaseUrl
    '{{REPO}}'       = $repoName
}
function Expand([string]$s) { foreach ($k in $tokens.Keys) { $s = $s.Replace($k, $tokens[$k]) }; return $s }

function Copy-Template([string]$From, [string]$To) {
    New-Item -ItemType Directory -Force $To | Out-Null
    Get-ChildItem -LiteralPath $From -Recurse -Force | ForEach-Object {
        $rel = $_.FullName.Substring($From.Length).TrimStart('\')
        $dest = Join-Path $To (Expand $rel)
        if ($_.PSIsContainer) { New-Item -ItemType Directory -Force $dest | Out-Null; return }
        New-Item -ItemType Directory -Force (Split-Path -Parent $dest) | Out-Null
        $isText = $_.Extension -in '.ts', '.json', '.md', '.txt', '.example', '.code-workspace', '' -or $_.Name -in '.gitignore', '.env.example'
        if ($isText -and $_.Length -gt 0) {
            $content = [System.IO.File]::ReadAllText($_.FullName)
            [System.IO.File]::WriteAllText($dest, (Expand $content), (New-Object System.Text.UTF8Encoding($false)))
        } else {
            Copy-Item -LiteralPath $_.FullName -Destination $dest -Force
        }
    }
}

Copy-Template $repoTemplate $Target
Copy-Template $projectTemplate $projectDir
Copy-Item (Join-Path $projectDir '.env.example') (Join-Path $projectDir '.env')

Write-Host "`nCreated $Target" -ForegroundColor Green
Get-ChildItem $projectDir -Recurse -File -Force | Where-Object { $_.FullName -notmatch 'node_modules' } |
    ForEach-Object { '  ' + $_.FullName.Substring($Target.Length).TrimStart('\') }

if ($Install) {
    Push-Location $projectDir
    try { npm install; npx playwright install chromium } finally { Pop-Location }
}
Write-Host "`nNext: fill USER_NAME / PASSWORD in $projectDir\.env, run 'npx playwright test --project=setup$Env', then 'git init' (a .gitignore keeps .env and .auth out of git)." -ForegroundColor Cyan
