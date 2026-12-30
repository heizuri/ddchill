# Local dev server for DDChill (Windows PowerShell, nothing to install).
# Serves the static files and applies the "rewrites" of vercel.json as a proxy,
# which "npx serve" does not do.
param([int]$Port = 3000)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\')
$types = @{
    '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
    '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json; charset=utf-8'
    '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'
    '.gif' = 'image/gif'; '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'; '.mp4' = 'video/mp4'; '.glb' = 'model/gltf-binary'
}
$rewrites = @((Get-Content (Join-Path $root 'vercel.json') -Raw -Encoding UTF8 | ConvertFrom-Json).rewrites | ForEach-Object {
    [pscustomobject]@{ Prefix = $_.source -replace ':path\*$', ''; Target = $_.destination -replace ':path\*$', '' }
})

function Send-Bytes($response, [int]$status, [string]$type, [byte[]]$bytes, [bool]$headOnly = ($request.HttpMethod -eq 'HEAD')) {
    $response.StatusCode = $status
    if ($type) { $response.ContentType = $type }
    $response.Headers['Cache-Control'] = 'no-store'
    $response.ContentLength64 = $bytes.Length
    if ($bytes.Length -and -not $headOnly) { $response.OutputStream.Write($bytes, 0, $bytes.Length) }
}

function Send-Proxy($request, $response, [string]$url) {
    $out = [Net.HttpWebRequest]::Create($url)
    $out.Method = $request.HttpMethod
    $out.AllowAutoRedirect = $false
    $out.Timeout = 15000
    $out.UserAgent = 'DDChill-dev-server'
    foreach ($name in 'apikey', 'Authorization') {
        if ($request.Headers[$name]) { $out.Headers[$name] = $request.Headers[$name] }
    }
    if ($request.HasEntityBody) {
        $out.ContentType = $request.ContentType
        $stream = $out.GetRequestStream()
        $request.InputStream.CopyTo($stream)
        $stream.Close()
    }
    $answer = $null
    try { $answer = $out.GetResponse() }
    catch {
        $web = $_.Exception.GetBaseException()
        if ($web -is [Net.WebException] -and $web.Response) { $answer = $web.Response }
        elseif ($_.Exception.InnerException -is [Net.WebException] -and $_.Exception.InnerException.Response) { $answer = $_.Exception.InnerException.Response }
        else {
            Write-Host "  upstream unreachable: $($web.Message)"
            Send-Bytes $response 502 'application/json; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes('{"error":"upstream_unreachable"}'))
            return
        }
    }
    try {
        $memory = New-Object IO.MemoryStream
        $answer.GetResponseStream().CopyTo($memory)
        if ($answer.Headers['Location']) { $response.RedirectLocation = $answer.Headers['Location'] }
        Send-Bytes $response ([int]$answer.StatusCode) $answer.ContentType $memory.ToArray()
    }
    finally { $answer.Close() }
}

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "DDChill: http://localhost:$Port/  (Ctrl+C to stop)"
try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        try {
            $path = $request.Url.AbsolutePath
            $rule = $rewrites | Where-Object { $path.StartsWith($_.Prefix) } | Select-Object -First 1
            if ($rule) {
                Send-Proxy $request $response ($rule.Target + $path.Substring($rule.Prefix.Length) + $request.Url.Query)
            }
            else {
                $relative = [Uri]::UnescapeDataString($path).TrimStart('/')
                if (-not $relative) { $relative = 'index.html' }
                $file = [IO.Path]::GetFullPath((Join-Path $root $relative))
                $hidden = $relative -match '(^|[\\/])\.'
                if (-not $hidden -and $file.StartsWith("$root\") -and [IO.File]::Exists($file)) {
                    Send-Bytes $response 200 $types[[IO.Path]::GetExtension($file).ToLower()] ([IO.File]::ReadAllBytes($file))
                }
                else { Send-Bytes $response 404 'text/plain; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes('Not found')) }
            }
            Write-Host "$($response.StatusCode) $($request.HttpMethod) $path"
        }
        catch { Write-Host "error: $($_.Exception.Message)" }
        finally { try { $response.Close() } catch { } }
    }
}
finally { $listener.Close() }
