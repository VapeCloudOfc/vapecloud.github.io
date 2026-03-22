param()

$PORT = 8001
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$PORT/")
$listener.Start()

"✅ Proxy rodando em http://localhost:$PORT"

while($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request  
    $res = $ctx.Response
    
    $res.Headers.Add("Access-Control-Allow-Origin","*")
    $res.Headers.Add("Access-Control-Allow-Methods","POST,OPTIONS")
    $res.Headers.Add("Access-Control-Allow-Headers","Content-Type,Authorization")
    
    if($req.HttpMethod -eq "OPTIONS") {
        $res.StatusCode = 200
        $res.Close()
        continue
    }
    
    if($req.Url.LocalPath -eq "/api/payments" -and $req.HttpMethod -eq "POST") {
        $sr = New-Object System.IO.StreamReader($req.InputStream)
        $body = $sr.ReadToEnd()
        $sr.Close()
        
        "POST /api/payments"
        
        try {
            $result = Invoke-WebRequest `
                -Uri "https://app.sigilopay.com.br/api/v1/payments" `
                -Method POST `
                -Body $body `
                -Headers @{"Authorization"="Bearer douzluhyuz5thw6uwe2clmzcy9n3brjc6t7e5j9j43p0x4997e0a7wu7fqhekyyb"} `
                -ContentType "application/json" `
                -UseBasicParsing
            
            "✅ SigiloPay Response: " + $result.StatusCode
            "Response Body: " + $result.Content
            
            $res.ContentType = "application/json"
            $buf = [System.Text.Encoding]::UTF8.GetBytes($result.Content)
            $res.ContentLength64 = $buf.Length
            $res.OutputStream.Write($buf,0,$buf.Length)
            $res.StatusCode = 200
        }
        catch {
            "❌ Error from SigiloPay: $_"
            $msg = $_.Exception.Message
            "Full error: " + $_.Exception
            
            $res.ContentType = "application/json"
            $err = '{"success":false,"error":"' + $msg + '"}'
            $buf = [System.Text.Encoding]::UTF8.GetBytes($err)
            $res.ContentLength64 = $buf.Length
            $res.OutputStream.Write($buf,0,$buf.Length)
            $res.StatusCode = 500
        }
    }
    
    $res.Close()
}
