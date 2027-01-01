# Installs the trial of PRTG Network Monitor on a throwaway computer and waits until it answers.
# A trial key ends one day. Then there is no PRTG to test with: the job says so and skips the rest, it does not fail.
function Skip-Test([string]$Why) {
    "::warning title=Not tested in PRTG::$Why The trial key has probably ended. A new one is on https://www.paessler.com/prtg/download, it goes into the secret PRTG_TRIAL_KEY."
    'ready=no' | Out-File $env:GITHUB_OUTPUT -Append -Encoding ascii
    exit 0
}
$ErrorActionPreference = 'Stop'
Get-Service W3SVC, WAS -ErrorAction SilentlyContinue | Stop-Service -Force
$file = "$env:RUNNER_TEMP\prtg.exe"
(New-Object Net.WebClient).DownloadFile('https://downloads.paessler.com/prtg/prtg_trial/prtg_installer.exe', $file)
$signature = Get-AuthenticodeSignature $file
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Paessler') { throw "Signature: $($signature.Status)" }
$setup = Start-Process $file -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/adminemail=support@automatio.ai', '/NoInitialAutoDisco=1', '/licensekeyname=prtgtrial', "/licensekey=$env:PRTG_TRIAL_KEY", "/LOG=$env:RUNNER_TEMP\prtg-setup.log" -PassThru
$ended = $setup.WaitForExit(600000)
if (-not $ended -or $setup.ExitCode) {
    if ($env:PRTG_TRIAL_KEY) { Get-Content "$env:RUNNER_TEMP\prtg-setup.log" -Tail 60 | ForEach-Object { $_.Replace($env:PRTG_TRIAL_KEY, '<key>') } }
    Skip-Test "The installer of PRTG $(if ($ended) { "ended with $($setup.ExitCode)" } else { 'did not end' })."
}
Get-Service PRTG* | Format-Table Name, Status, StartType -AutoSize
$until = (Get-Date).AddMinutes(8)
do {
    Start-Sleep -Seconds 5
    $state = try { (Invoke-WebRequest 'http://127.0.0.1/api/getstatus.htm?id=0&username=prtgadmin&password=prtgadmin' -UseBasicParsing -TimeoutSec 20).StatusCode } catch { 0 }
} until ($state -eq 200 -or (Get-Date) -gt $until)
if ($state -ne 200) { Skip-Test 'PRTG is installed but does not answer.' }
'ready=yes' | Out-File $env:GITHUB_OUTPUT -Append -Encoding ascii
