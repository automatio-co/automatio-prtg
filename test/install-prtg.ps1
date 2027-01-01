# Installs the trial of PRTG Network Monitor on a throwaway computer and waits until it answers.
$ErrorActionPreference = 'Stop'
Get-Service W3SVC, WAS -ErrorAction SilentlyContinue | Stop-Service -Force
$file = "$env:RUNNER_TEMP\prtg.exe"
(New-Object Net.WebClient).DownloadFile('https://downloads.paessler.com/prtg/prtg_trial/prtg_installer.exe', $file)
$signature = Get-AuthenticodeSignature $file
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Paessler') { throw "Signature: $($signature.Status)" }
$setup = Start-Process $file -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/adminemail=support@automatio.ai', '/NoInitialAutoDisco=1', '/licensekeyname=prtgtrial', "/licensekey=$env:PRTG_TRIAL_KEY", "/LOG=$env:RUNNER_TEMP\prtg-setup.log" -PassThru
if (-not $setup.WaitForExit(600000)) { Get-Content "$env:RUNNER_TEMP\prtg-setup.log" -Tail 60; throw 'The installer did not end.' }
"Installer ended with $($setup.ExitCode)"
if ($setup.ExitCode) { Get-Content "$env:RUNNER_TEMP\prtg-setup.log" -Tail 150 | ForEach-Object { $_.Replace($env:PRTG_TRIAL_KEY, '<key>') }; throw 'No PRTG.' }
Get-Service PRTG* | Format-Table Name, Status, StartType -AutoSize
