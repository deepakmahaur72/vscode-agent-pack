<#
.SYNOPSIS
  Scans a Playwright project's helper + spec files and diffs them against reference-helpers.ts.

.DESCRIPTION
  Run this BEFORE writing or running any test (workflow step 1, "Helper sync").
  It lists method/function names found in:
    - <Project>\pages\*.ts          (page objects / helpers)
    - <Project>\tests\*.ts          (inline functions and helper consts inside specs)
  and compares them with the names defined in reference-helpers.ts (including commented-out ones).

  Output:
    NEW      - in the project, not in the reference  -> read it; if generic and working, copy it into reference-helpers.ts
    MISSING  - in the reference, not in the project  -> copy it into the project's helpers.ts if the flow needs it
    COMMON   - in both                               -> if the body differs, keep the better one (see SKILL.md)

.EXAMPLE
  powershell -File scan-helpers.ps1 -Project D:\Repos\Playwright_Contoso\playwright
#>
param(
    [Parameter(Mandatory = $true)][string]$Project,
    [string]$Reference
)
if (-not $Reference) { $Reference = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'reference-helpers.ts' }

# Names that are test lifecycle / language noise, not helpers
$ignore = @('constructor', 'if', 'for', 'while', 'switch', 'catch', 'test', 'describe', 'expect', 'beforeEach', 'afterEach', 'beforeAll', 'afterAll', 'require', 'function', 'return')

function Get-Names([string[]]$Files) {
    $result = @{}
    foreach ($f in $Files) {
        $text = Get-Content -Raw -LiteralPath $f
        $patterns = @(
            '(?m)^\s*(?://\s*)?(?:export\s+)?(?:public\s+|private\s+|static\s+)*async\s+(?:function\s+)?([A-Za-z_]\w*)\s*\(',          # async name(  /  async function name(
            '(?m)^\s*(?://\s*)?(?:export\s+)?function\s+([A-Za-z_]\w*)\s*\(',                                                        # function name(
            '(?m)^\s*(?:public\s+|private\s+|static\s+)*([A-Za-z_]\w*)\s*\([^)]*\)\s*(?::\s*[\w<>\[\]| ]+)?\s*\{',                   # sync class method name(...) {
            '(?m)^(?:export\s+)?const\s+([A-Za-z_]\w*)\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::\s*[\w<>\[\]| ]+)?\s*=>'                   # top-level const name = (...) =>
        )
        foreach ($p in $patterns) {
            foreach ($m in [regex]::Matches($text, $p)) {
                $n = $m.Groups[1].Value
                if ($ignore -notcontains $n -and -not $result.ContainsKey($n)) { $result[$n] = (Split-Path $f -Leaf) }
            }
        }
    }
    return $result
}

$projectFiles = @()
foreach ($sub in 'pages', 'tests') {
    $dir = Join-Path $Project $sub
    if (Test-Path $dir) { $projectFiles += Get-ChildItem $dir -Recurse -Filter *.ts | Select-Object -ExpandProperty FullName }
}
if (-not $projectFiles) { Write-Error "No .ts files found under $Project\pages or $Project\tests"; exit 1 }
if (-not (Test-Path $Reference)) { Write-Error "Reference file not found: $Reference"; exit 1 }

$proj = Get-Names $projectFiles
$ref = Get-Names @($Reference)

$new = $proj.Keys | Where-Object { -not $ref.ContainsKey($_) } | Sort-Object
$missing = $ref.Keys | Where-Object { -not $proj.ContainsKey($_) } | Sort-Object
$common = $proj.Keys | Where-Object { $ref.ContainsKey($_) } | Sort-Object

Write-Host "`n== NEW in project (not in reference-helpers.ts) - review, promote if generic + working ==" -ForegroundColor Green
if ($new) { $new | ForEach-Object { '  {0,-45} ({1})' -f $_, $proj[$_] } } else { '  (none)' }

Write-Host "`n== MISSING in project (exists in reference-helpers.ts) - copy if the flow needs it ==" -ForegroundColor Yellow
if ($missing) { $missing | ForEach-Object { '  ' + $_ } } else { '  (none)' }

Write-Host "`n== COMMON (compare bodies if you suspect differences) ==" -ForegroundColor Cyan
if ($common) { ($common -join ', ') } else { '  (none)' }

# Keep the new-project template in sync with the reference: every reference helper should exist in templates\project\pages\helpers.ts
$templateHelpers = Join-Path (Split-Path -Parent $Reference) 'templates\project\pages\helpers.ts'
if (Test-Path $templateHelpers) {
    $tpl = Get-Names @($templateHelpers)
    $notInTemplate = $ref.Keys | Where-Object { -not $tpl.ContainsKey($_) } | Sort-Object
    Write-Host "`n== TEMPLATE out of sync (in reference-helpers.ts, missing in templates\project\pages\helpers.ts) - add them so new projects get them ==" -ForegroundColor Magenta
    if ($notInTemplate) { $notInTemplate | ForEach-Object { '  ' + $_ } } else { '  (in sync)' }
}
Write-Host ''
