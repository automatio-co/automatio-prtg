# Installs the trial of PRTG Network Monitor on a throwaway computer and waits until it answers.
$ErrorActionPreference = 'Stop'
$file = "$env:RUNNER_TEMP\prtg.exe"
(New-Object Net.WebClient).DownloadFile('https://downloads.paessler.com/prtg/prtg_trial/prtg_installer.exe', $file)
$signature = Get-AuthenticodeSignature $file
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Paessler') { throw "Signature: $($signature.Status)" }
$setup = Start-Process $file -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/adminemail=support@automatio.ai', '/NoInitialAutoDisco=1', "/LOG=$env:RUNNER_TEMP\prtg-setup.log" -PassThru
if (-not $setup.WaitForExit(600000)) { Get-Content "$env:RUNNER_TEMP\prtg-setup.log" -Tail 60; throw 'The installer did not end.' }
"Installer ended with $($setup.ExitCode)"
Get-Content "$env:RUNNER_TEMP\prtg-setup.log" -Tail 5
Get-Service PRTG* | Format-Table Name, Status, StartType -AutoSize
