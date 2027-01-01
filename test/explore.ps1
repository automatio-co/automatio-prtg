$o = "$env:RUNNER_TEMP\out"; mkdir $o -Force | Out-Null
netstat -ano | findstr LISTENING | findstr /R ":80 :443 :8443 :1616 :8080"
dir "C:\Program Files (x86)\PRTG Network Monitor" | select Name | Out-String
dir "C:\Program Files (x86)\PRTG Network Monitor\Notifications" -Recurse | select FullName | Out-String
$a = 'username=prtgadmin&password=prtgadmin'
$base = $null
foreach ($i in 1..40) {
  foreach ($b in 'https://127.0.0.1','http://127.0.0.1','https://127.0.0.1:8443','http://127.0.0.1:8080') {
    $r = curl.exe -sk -m 10 -o "$o\status.json" -w '%{http_code}' "$b/api/getstatus.htm?id=0&$a"
    if ($r -eq '200') { $base = $b; break }
  }
  if ($base) { break }; Start-Sleep 10; "$i $r"
}
"base $base"; gc "$o\status.json" -TotalCount 5
if (-not $base) { exit 1 }
curl.exe -sk -o "$o\sensors.json" "$base/api/table.json?content=sensors&output=json&columns=objid,name,type,device,status,message&count=100&$a"; gc "$o\sensors.json"
curl.exe -sk -o "$o\devices.json" "$base/api/table.json?content=devices&output=json&columns=objid,name,host&count=100&$a"; gc "$o\devices.json"
curl.exe -sk -o "$o\notif.json" "$base/api/table.json?content=notifications&output=json&columns=objid,name&count=100&$a"; gc "$o\notif.json"
curl.exe -skL -c "$o\jar" -b "$o\jar" -o "$o\login.html" -w "%{http_code} %{url_effective}`n" -d "username=prtgadmin&password=prtgadmin&loginurl=" "$base/public/checklogin.htm"
foreach ($p in 'myaccount.htm?tabid=3','myaccount.htm?tabid=2','myaccount.htm','editnotification.htm?id=300&tabid=1','controls/editnotification.htm?id=300','editnotification.htm?id=new&tabid=1','addnotification.htm','apikeys.htm','controls/addapikey.htm') {
  $n = ($p -replace '[^\w]','_') + '.html'
  curl.exe -skL -b "$o\jar" -o "$o\$n" -w "$p %{http_code} %{size_download} %{url_effective}`n" "$base/$p"
}
Remove-Item "$o\jar"
