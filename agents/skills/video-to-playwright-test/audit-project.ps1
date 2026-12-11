<#
.SYNOPSIS
  Audits a Playwright project against the standard in templates\project and prints findings + best-practice suggestions.

.DESCRIPTION
  Read-only. Run it (workflow step 1, next to scan-helpers.ps1) on any project, and when the user asks to "check/improve the project".
  Output sections:
    MISSING     files/settings the standard has and the project lacks      -> SUGGEST (copy from templates\project)
    RISK        secrets in git, password logging, test.only, ...           -> SUGGEST, high priority
    DIFFERENT   project differs from the standard (not necessarily wrong)  -> mention, don't force
    NEW         things in the project the standard doesn't have            -> candidates to promote into templates\project (if they proved to work)
  The agent shows the findings with the suggested code, and changes the project ONLY after the user agrees.

.EXAMPLE
  powershell -File audit-project.ps1 -Project D:\Repos\Playwright_Contoso\playwright
#>
param([Parameter(Mandatory = $true)][string]$Project)

$skillDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$tpl = Join-Path $skillDir 'templates\project'
if (-not (Test-Path $Project)) { Write-Error "Project folder not found: $Project"; exit 1 }

$missing = New-Object System.Collections.Generic.List[string]
$risk = New-Object System.Collections.Generic.List[string]
$different = New-Object System.Collections.Generic.List[string]
$new = New-Object System.Collections.Generic.List[string]

function Read([string]$rel) { $p = Join-Path $Project $rel; if (Test-Path $p) { Get-Content -Raw -LiteralPath $p } else { $null } }

# 1. Required structure (from the template; token-named files are matched by pattern)
$required = @('package.json', 'tsconfig.json', 'playwright.config.ts', '.gitignore', '.env.example', '.vscode\mcp.json', 'pages\helpers.ts', 'tests\auth.setup.ts', 'tests\recordings', 'tests\downloads', 'test-data', '.auth')
foreach ($r in $required) { if (-not (Test-Path (Join-Path $Project $r))) { $missing.Add("$r  (copy from templates\project\$r)") } }
if (-not (Test-Path (Join-Path $Project '.env'))) { $missing.Add('.env  (create from .env.example; never commit it)') }
if (-not (Get-ChildItem (Join-Path $Project 'tests') -Filter *.spec.ts -ErrorAction SilentlyContinue)) { $missing.Add('tests\*.spec.ts  (no scenarios yet)') }

# 2. Secrets / sessions in git, .gitignore
$gi = Read '.gitignore'
foreach ($entry in '.env', '.auth') {
    if ($gi -and $gi -notmatch [regex]::Escape($entry)) { $missing.Add(".gitignore does not ignore '$entry'  (see templates\project\.gitignore)") }
}
$gitRoot = (& git -C $Project rev-parse --show-toplevel 2>$null)
if ($gitRoot) {
    $tracked = & git -C $Project ls-files -- '.env' '.env.*' '.auth/*' '*/.env' 2>$null | Where-Object { $_ -and $_ -notmatch '\.env\.example$' -and $_ -notmatch '\.gitkeep$' }
    foreach ($t in $tracked) { $risk.Add("TRACKED IN GIT: $t  -> 'git rm --cached $t', add to .gitignore, rotate the password if the repo was shared") }
}

# 3. package.json
$pkg = Read 'package.json'
if ($pkg) {
    foreach ($dep in '@playwright/test', 'dotenv', 'yaml') { if ($pkg -notmatch [regex]::Escape("`"$dep`"")) { $missing.Add("package.json lacks dependency '$dep'") } }
    if ($pkg -notmatch '"scripts"\s*:\s*\{\s*\}' -and $pkg -notmatch '"test"') { $different.Add("package.json has scripts but no 'test'/'auth' script (template has both)") }
    if ($pkg -match '"scripts"\s*:\s*\{\s*\}') { $missing.Add("package.json scripts are empty: add 'auth' and 'test' scripts (see template)") }
    $tplPkg = Get-Content -Raw (Join-Path $tpl 'package.json') | ConvertFrom-Json
    try {
        $projPkg = $pkg | ConvertFrom-Json
        $tplDeps = @($tplPkg.dependencies.PSObject.Properties.Name) + @($tplPkg.devDependencies.PSObject.Properties.Name)
        $projDeps = @($projPkg.dependencies.PSObject.Properties.Name) + @($projPkg.devDependencies.PSObject.Properties.Name)
        foreach ($d in $projDeps) { if ($d -and $tplDeps -notcontains $d) { $new.Add("package.json dependency '$d' (not in template)") } }
    } catch { }
}

# 4. playwright.config.ts
$cfg = Read 'playwright.config.ts'
if ($cfg) {
    if ($cfg -notmatch 'dotenv') { $missing.Add("playwright.config.ts does not load .env via dotenv") }
    if ($cfg -notmatch 'storageState') { $missing.Add("playwright.config.ts has no storageState (login should come from the setup project)") }
    if ($cfg -notmatch '\.setup\\?\.ts') { $missing.Add("playwright.config.ts has no 'setup' project matching *.setup.ts") }
    if ($cfg -notmatch 'baseURL:\s*process\.env\.BASEURL') { $different.Add("baseURL is not taken from process.env.BASEURL") }
    if ($cfg -match 'workers:\s*process\.env\.CI\s*\?\s*1\s*:\s*1') { $different.Add("workers: 'process.env.CI ? 1 : 1' is always 1 -> write 'workers: 1' (BC tests share one environment)") }
    if ($cfg -match 'testMatch:\s*/\.\*[A-Za-z]+\\?\.spec\\?\.ts/' -and $cfg -notmatch 'testMatch:\s*/\.\*\\\.spec\\\.ts/') { $different.Add("testMatch lists specific spec names: every new spec needs a config change. Template uses /.*\.spec\.ts/ (all specs)") }
    if ($cfg -notmatch 'trace:') { $missing.Add("playwright.config.ts: no 'trace' setting (template: 'on-first-retry')") }
    foreach ($key in 'timeout:', 'expect:', 'globalSetup', 'actionTimeout', 'navigationTimeout', 'viewport') { if ($cfg -match $key) { $new.Add("playwright.config.ts sets '$key' (not in template)") } }
}

# 5. auth.setup.ts
$auth = Read 'tests\auth.setup.ts'
if ($auth) {
    if ($auth -match 'console\.log\([^)]*\$\{?\s*password') { $risk.Add("tests\auth.setup.ts prints the password to the console -> remove it (template logs only the user name)") }
    if ($auth -notmatch 'storageState') { $missing.Add("tests\auth.setup.ts does not save the storage state") }
    if ($auth -match 'waitForTimeout\(\s*\d+') { $different.Add("tests\auth.setup.ts waits a fixed time for MFA (same as template; replace with an explicit wait for the home page if MFA is not used)") }
}

# 6. Specs: risky patterns and repeated inline code
$specs = Get-ChildItem (Join-Path $Project 'tests') -Filter *.spec.ts -ErrorAction SilentlyContinue
foreach ($s in $specs) {
    $c = Get-Content -Raw -LiteralPath $s.FullName
    $n = $s.Name
    if ($c -match '\btest\.only\(') { $risk.Add("$n has test.only") }
    if ($c -match '(?i)(password|passwd|secret|token)\s*[:=]\s*[''"][^''"]{4,}') { $risk.Add("$n looks like it contains a hard-coded secret") }
    $inline = ([regex]::Matches($c, [regex]::Escape("page.locator('iframe[title=`"undefined`"]').contentFrame()"))).Count
    if ($inline -ge 3) { $different.Add("$n repeats the iframe locator $inline times -> use 'const bc = (page) => page.frameLocator(...)' or the helpers (templates\project\tests\<Name>Scenarios.spec.ts)") }
    if ($c -match 'nth-child|thm-bgcolor|thm-bdrcolor') { $different.Add("$n uses position/theme-class selectors (nth-child / thm-*): derive a row-based locator (see SKILL.md 'Matrix / long grids')") }
    $waits = ([regex]::Matches($c, 'waitForTimeout\(')).Count
    if ($waits -ge 3) { $different.Add("$n has $waits waitForTimeout calls: prefer waiting for state; only lookup searches (searchInLookup) may use fixed pauses") }
    if ($c -match "vendorInvoice|Vendor Invoice No") {
        if ($c -notmatch 'Date\.now\(\)|new Date\(|crypto|randomUUID') { $risk.Add("$n fills Vendor Invoice No. without a generated unique value (BC rejects duplicates on rerun)") }
        elseif ($c -match "new Date\(\)\.getFullYear\(\)\s*\+\s*new Date\(\)\.getDate\(\)") { $different.Add("$n builds Vendor Invoice No. from year+day+hour+minute: can repeat within the same minute or on the same day number of another month -> use `TEST`+Date.now().toString().slice(-8)") }
    }
    if ($c -match 'console\.log' -and $c -notmatch 'beforeEach') { $new.Add("$n uses console.log outside beforeEach (fine for debugging; remove debris before finishing)") }
}

# 7. Helpers file
if (Test-Path (Join-Path $Project 'pages\helpers.ts')) {
    $h = Read 'pages\helpers.ts'
    if ($h -notmatch 'selectLookupValue') { $missing.Add("pages\helpers.ts lacks selectLookupValue (run scan-helpers.ps1 and copy from reference-helpers.ts)") }
    if ($h -notmatch 'clickPageAction')   { $missing.Add("pages\helpers.ts lacks clickPageAction") }
    if ($h -notmatch 'fillMatrixQuantity'){ $missing.Add("pages\helpers.ts lacks fillMatrixQuantity") }
}

function Show([string]$title, $items, $color) {
    Write-Host "`n== $title ==" -ForegroundColor $color
    if ($items.Count) { $items | ForEach-Object { '  - ' + $_ } } else { '  (none)' }
}
Write-Host "Audit of $Project against templates\project" -ForegroundColor White
Show 'RISK (fix first)' $risk Red
Show 'MISSING vs standard (suggest to add)' $missing Yellow
Show 'DIFFERENT from standard (mention, do not force)' $different Cyan
Show 'NEW in project (promote into templates\project if it proved to work)' $new Green
Write-Host "`nNext: show these findings to the user with the suggested code; change the project only after the user agrees." -ForegroundColor Gray
