# Creates a self-signed certificate used by "npm run start-pwa" to serve the production build over https.
# Service worker, install prompt and other PWA features need a secure context also when opened from other devices in LAN.
# The certificate is created only once (delete the output folder to recreate it, e.g. after the LAN address changed)
# and on Windows it is added to the current user trusted root store, so the browsers accept it.
param(
    [string]$OutDir = (Join-Path $PSScriptRoot '..' 'ssl'),
    # don't add the certificate to the trusted root store
    [switch]$SkipTrust
)

$ErrorActionPreference = 'Stop'
$certPath = Join-Path $OutDir 'cert.pem'
$keyPath = Join-Path $OutDir 'key.pem'

if ((Test-Path $certPath) -and (Test-Path $keyPath)) {
    Write-Host "Using existing certificate $certPath"
    exit 0
}

New-Item -ItemType Directory -Force $OutDir | Out-Null

$sanBuilder = [System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
$sanBuilder.AddDnsName('localhost')
$sanBuilder.AddDnsName([System.Net.Dns]::GetHostName())
$sanBuilder.AddIpAddress([System.Net.IPAddress]::Loopback)
$sanBuilder.AddIpAddress([System.Net.IPAddress]::IPv6Loopback)

# LAN addresses to be able to test the app from a phone or tablet
$lanAddresses = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
    Where-Object { $_.OperationalStatus -eq 'Up' } |
    ForEach-Object { $_.GetIPProperties().UnicastAddresses } |
    Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and -not [System.Net.IPAddress]::IsLoopback($_.Address) } |
    ForEach-Object { $_.Address }

foreach ($address in $lanAddresses) {
    $sanBuilder.AddIpAddress($address)
}

$rsa = [System.Security.Cryptography.RSA]::Create(2048)
$request = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
    'CN=Dugong Gas Planner local', $rsa,
    [System.Security.Cryptography.HashAlgorithmName]::SHA256,
    [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
$request.CertificateExtensions.Add($sanBuilder.Build())
$request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false, $false, 0, $true))
$serverAuth = [System.Security.Cryptography.OidCollection]::new()
$serverAuth.Add([System.Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.1')) | Out-Null
$request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($serverAuth, $false))

$now = [System.DateTimeOffset]::UtcNow
# browsers reject server certificates valid longer than 398 days
$certificate = $request.CreateSelfSigned($now.AddDays(-1), $now.AddDays(397))

Set-Content -Path $certPath -Value $certificate.ExportCertificatePem() -NoNewline
Set-Content -Path $keyPath -Value $rsa.ExportPkcs8PrivateKeyPem() -NoNewline
Write-Host "Created certificate $certPath for localhost and $($lanAddresses -join ', ')"

if ($IsWindows -and -not $SkipTrust) {
    # Windows asks the user to confirm adding the certificate
    $store = [System.Security.Cryptography.X509Certificates.X509Store]::new('Root', 'CurrentUser')
    $store.Open('ReadWrite')
    try {
        $store.Add([System.Security.Cryptography.X509Certificates.X509Certificate2]::new($certificate.Export('Cert')))
        Write-Host 'Certificate added to the current user trusted root store, restart the browser to apply it.'
    }
    finally {
        $store.Close()
    }
}
