# Tests of the functions that need no PRTG. Windows PowerShell 5.1: powershell -File test\unit.ps1
$ErrorActionPreference = 'Stop'
$tree = [Management.Automation.Language.Parser]::ParseFile("$PSScriptRoot\..\Automatio-Answer.ps1", [ref]$null, [ref]$null)
foreach ($function in $tree.FindAll({ $args[0] -is [Management.Automation.Language.FunctionDefinitionAst] }, $true)) { . ([scriptblock]::Create($function.Extent.Text)) }
$dots = [string][char]0x2026
$failed = 0
function Test-Same($What, $Got, $Expected) {
    if ($Got -ceq $Expected) { "  ok: $What" } else { $script:failed++; "  NOT OK: $What`n    got:      $Got`n    expected: $Expected" }
}

$cases = @(
    , @('password: hunter2 is wrong', "password: $dots is wrong")
    , @('GET /health?token=abc123 HTTP/1.1', "GET /health?token=$dots HTTP/1.1")
    , @('Authorization: Bearer abcdefghijkl', "Authorization: $dots")
    , @('SNMP community=public', "SNMP community=$dots")
    , @('connect to 10.1.2.3:443 failed', 'connect to IP:443 failed')
    , @('no answer from fe80::1ff:fe23:4567:890a', 'no answer from IP')
    , @('connect to 127.0.0.1:8081 failed', 'connect to 127.0.0.1:8081 failed')
    , @('https://jane:pw@shop.acme.example/x is down', 'https://host.example/x is down')
    , @('mail to jane.doe@acme.example failed', "mail to $dots failed")
    , @('\\srv-db-01\backup$ not found', '\\NAME\backup$ not found')
    , @('C:\Users\jane\x.log', 'C:\Users\USER\x.log')
    , @('ACME-web and acme: full', 'ACME-web and NAME: full')
    , @('Connection refused (socket error # 10061)', 'Connection refused (socket error # 10061)')
    , @('Version 15.2.1544.11 of Exchange, 12 % free', 'Version 15.2.1544.11 of Exchange, 12 % free')
    , @('Last check at 10:15:30', 'Last check at 10:15:30')
)
foreach ($case in $cases) { Test-Same $case[0] (Hide-Name $case[0] @('acme')) $case[1] }
Test-Same 'HTML of PRTG' (ConvertFrom-Html '<div class="status">Down &amp; out<div class="x"></div></div>') 'Down & out'
if ($failed) { throw "$failed failed" }
'PASS'
