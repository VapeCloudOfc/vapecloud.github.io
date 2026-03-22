$port = 8000
$rootDir = Get-Location
$publicKey = 'tikt79299_xhxdpp00ak572244'
$secretKey = 'zbb8i9gfmo3k254qs9eu52dgqj4rzhi9bnhuxc0pn1vyps495x7pfthgpk7y46xk'
$sigiloPayUrl = 'https://app.sigilopay.com.br/api/v1/gateway/pix/receive'

function Write-JsonResponse {
    param(
        $Response,
        [int]$StatusCode,
        $Payload
    )

    $json = $Payload | ConvertTo-Json -Depth 10 -Compress
    $buffer = [System.Text.Encoding]::UTF8.GetBytes($json)
    $Response.StatusCode = $StatusCode
    $Response.ContentType = 'application/json'
    $Response.ContentLength64 = $buffer.Length
    $Response.OutputStream.Write($buffer, 0, $buffer.Length)
}

function Get-RequestBody {
    param($Request)

    $reader = New-Object System.IO.StreamReader($Request.InputStream)
    $body = $reader.ReadToEnd()
    $reader.Close()

    if (-not $body) {
        return @{}
    }

    return $body | ConvertFrom-Json
}

function Normalize-Amount {
    param($Value)

    try {
        $amount = [decimal]$Value
        if ($amount -le 0) {
            return $null
        }

        return [math]::Round($amount, 2)
    } catch {
        return $null
    }
}

function Digits-Only {
    param($Value)
    return ([string]$Value) -replace '\D', ''
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")

try {
    $listener.Start()
    Write-Host @"
Servidor rodando em http://localhost:$port
Proxy SigiloPay PIX: http://localhost:$port/api/payments
"@

    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        $response.Headers.Add('Access-Control-Allow-Origin', '*')
        $response.Headers.Add('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE')
        $response.Headers.Add('Access-Control-Allow-Headers', 'Content-Type, Authorization')

        if ($request.HttpMethod -eq 'OPTIONS') {
            $response.StatusCode = 200
            $response.Close()
            continue
        }

        if ($request.Url.LocalPath -eq '/api/payments' -and $request.HttpMethod -eq 'POST') {
            try {
                $payload = Get-RequestBody $request
                $amount = Normalize-Amount $payload.amount
                $customer = $payload.customer
                $document = Digits-Only $customer.document
                $phone = Digits-Only $customer.phone

                if (-not $payload.order_id -or -not $amount) {
                    Write-JsonResponse $response 400 @{
                        statusCode = 400
                        errorCode = 'INVALID_ORDER'
                        message = 'order_id e amount sao obrigatorios.'
                        details = @{
                            order_id = $payload.order_id
                            amount = $payload.amount
                        }
                    }
                    $response.Close()
                    continue
                }

                if (-not $customer.name -or -not $customer.email -or -not $phone -or $document.Length -ne 11) {
                    Write-JsonResponse $response 400 @{
                        statusCode = 400
                        errorCode = 'INVALID_CUSTOMER'
                        message = 'Nome, email, telefone e CPF valido sao obrigatorios para gerar o PIX.'
                        details = @{
                            name = [bool]$customer.name
                            email = [bool]$customer.email
                            phone = $phone
                            documentLength = $document.Length
                        }
                    }
                    $response.Close()
                    continue
                }

                $sigiloPayload = [ordered]@{
                    identifier = [string]$payload.order_id
                    amount = $amount
                    client = [ordered]@{
                        name = [string]$customer.name
                        email = ([string]$customer.email).ToLowerInvariant()
                        phone = $phone
                        document = $document
                    }
                }

                $jsonBody = $sigiloPayload | ConvertTo-Json -Depth 10 -Compress
                $result = Invoke-WebRequest `
                    -Uri $sigiloPayUrl `
                    -Method POST `
                    -Body $jsonBody `
                    -Headers @{ 'x-public-key' = $publicKey; 'x-secret-key' = $secretKey } `
                    -ContentType 'application/json' `
                    -UseBasicParsing

                $gatewayResponse = $result.Content | ConvertFrom-Json
                $responsePayload = [ordered]@{
                    success = $true
                    gateway = 'sigilopay'
                    orderId = [string]$payload.order_id
                    amount = $amount
                    status = if ($gatewayResponse.status) { $gatewayResponse.status } else { 'pending' }
                    transactionId = if ($gatewayResponse.id) { $gatewayResponse.id } elseif ($gatewayResponse.transactionId) { $gatewayResponse.transactionId } else { [string]$payload.order_id }
                    pixCode = if ($gatewayResponse.pixCode) { $gatewayResponse.pixCode } elseif ($gatewayResponse.pix_code) { $gatewayResponse.pix_code } elseif ($gatewayResponse.copyPaste) { $gatewayResponse.copyPaste } else { $gatewayResponse.payload }
                    qrCode = if ($gatewayResponse.qrCode) { $gatewayResponse.qrCode } elseif ($gatewayResponse.qr_code) { $gatewayResponse.qr_code } else { '' }
                    raw = $gatewayResponse
                }

                Write-JsonResponse $response $result.StatusCode $responsePayload
            } catch {
                $message = $_.Exception.Message
                $gatewayBody = $null

                if ($_.Exception.Response) {
                    try {
                        $stream = $_.Exception.Response.GetResponseStream()
                        if ($stream) {
                            $tmpReader = New-Object System.IO.StreamReader($stream)
                            $gatewayBody = $tmpReader.ReadToEnd()
                            $tmpReader.Close()
                        }
                    } catch {}
                }

                $gatewayError = $null
                if ($gatewayBody) {
                    try {
                        $gatewayError = $gatewayBody | ConvertFrom-Json
                    } catch {}
                }

                Write-JsonResponse $response 502 @{
                    statusCode = if ($gatewayError.statusCode) { $gatewayError.statusCode } else { 502 }
                    errorCode = if ($gatewayError.errorCode) { $gatewayError.errorCode } else { 'SIGILOPAY_ERROR' }
                    message = if ($gatewayError.message) { $gatewayError.message } else { 'Erro ao conectar com a API da SigiloPay.' }
                    details = if ($gatewayError.details) { $gatewayError.details } elseif ($gatewayBody) { $gatewayBody } else { $message }
                }
            }

            $response.Close()
            continue
        }

        $path = $request.Url.LocalPath
        if ($path -eq '/') { $path = '/final.html' }

        $filePath = Join-Path $rootDir ("." + $path)
        $filePath = $filePath -replace '/', '\'

        if (Test-Path $filePath -PathType Leaf) {
            $extension = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
            $contentTypes = @{
                '.html' = 'text/html'
                '.css' = 'text/css'
                '.js' = 'text/javascript'
                '.json' = 'application/json'
                '.png' = 'image/png'
                '.jpg' = 'image/jpeg'
                '.gif' = 'image/gif'
                '.svg' = 'image/svg+xml'
                '.woff' = 'font/woff'
                '.woff2' = 'font/woff2'
            }

            $response.ContentType = if ($contentTypes.ContainsKey($extension)) { $contentTypes[$extension] } else { 'application/octet-stream' }
            $buffer = [System.IO.File]::ReadAllBytes($filePath)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
            $response.StatusCode = 200
        } else {
            $response.StatusCode = 404
            $response.ContentType = 'text/plain'
            $message = [System.Text.Encoding]::UTF8.GetBytes('404 - Arquivo nao encontrado')
            $response.OutputStream.Write($message, 0, $message.Length)
        }

        $response.Close()
    }
}
finally {
    $listener.Stop()
    $listener.Dispose()
}
