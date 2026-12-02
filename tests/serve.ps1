# 작은 로컬 서버 (Node/Python 없이 PowerShell만으로 동작)
# 사용: powershell -ExecutionPolicy Bypass -File tests/serve.ps1 -Root www -Port 8765
param([string]$Root = ".", [int]$Port = 8765)
$Root = (Resolve-Path $Root).Path
$types = @{ ".html"="text/html; charset=utf-8"; ".json"="application/json; charset=utf-8"; ".js"="text/javascript; charset=utf-8"; ".css"="text/css"; ".woff2"="font/woff2"; ".png"="image/png"; ".svg"="image/svg+xml"; ".jpg"="image/jpeg" }
$l = [System.Net.HttpListener]::new()
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
Write-Host "serving $Root on http://localhost:$Port"
while ($l.IsListening) {
  $c = $l.GetContext()
  try {
    $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath.TrimStart('/'))
    if ($p -eq "" -or $p.EndsWith("/")) { $p = $p + "index.html" }
    $f = [IO.Path]::GetFullPath((Join-Path $Root $p))
    if ($f.StartsWith($Root) -and (Test-Path $f -PathType Leaf)) {
      $b = [IO.File]::ReadAllBytes($f)
      $ext = [IO.Path]::GetExtension($f).ToLower()
      if ($types[$ext]) { $c.Response.ContentType = $types[$ext] }
      $c.Response.Headers.Add("Cache-Control", "no-store")
      $c.Response.ContentLength64 = $b.Length
      $c.Response.OutputStream.Write($b, 0, $b.Length)
    } else { $c.Response.StatusCode = 404 }
  } catch { $c.Response.StatusCode = 500 }
  $c.Response.Close()
}
