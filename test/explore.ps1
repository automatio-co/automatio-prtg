$o = "$env:RUNNER_TEMP\out"; mkdir $o -Force | Out-Null
foreach ($i in 1..60) { if ((curl.exe -s -m 10 -o NUL -w '%{http_code}' 'http://127.0.0.1/api/getstatus.htm?id=0&username=prtgadmin&password=prtgadmin') -eq '200') { break }; Start-Sleep 5 }
Start-Sleep 45
cd test; npm init -y | Out-Null; npm i playwright-core@1.57 2>&1 | Select -Last 1
node explore.mjs $o
