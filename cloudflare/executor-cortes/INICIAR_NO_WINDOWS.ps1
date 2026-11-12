# Iniciador temporário do executor Jamal no PC Windows.
# A chave é solicitada sem eco e fica apenas na memória durante a sessão.
$ErrorActionPreference = 'Stop'
$containerName = 'jamal-executor-local'
$imageName = 'jamal-executor:local'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker não encontrado. Instale o Docker Desktop e abra-o antes de executar este arquivo.'
}

$null = docker info 2>&1
if ($LASTEXITCODE -ne 0) {
    throw 'O Docker Desktop não está iniciado. Abra-o, aguarde ficar pronto e execute este arquivo novamente.'
}

Push-Location $PSScriptRoot
try {
    Write-Host 'Preparando o executor (a primeira compilação pode demorar)...' -ForegroundColor Cyan
    docker build -t $imageName .
    if ($LASTEXITCODE -ne 0) {
        throw 'A compilação do executor falhou. Confira as mensagens do Docker acima.'
    }

    $secureToken = Read-Host 'Cole a chave JAMAL_WORKER_TOKEN gerada no painel (entrada oculta)' -AsSecureString
    $tokenPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
    try {
        $token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPointer)
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPointer)
    }

    if ($token -notmatch '^[a-f0-9]{64}$') {
        $token = $null
        throw 'A chave precisa ter 64 caracteres hexadecimais minúsculos. Gere uma chave nova no painel e tente novamente.'
    }

    $env:JAMAL_WORKER_TOKEN = $token
    $token = $null
    Write-Host 'Executor iniciado. Deixe esta janela e o PC ligados durante o processamento.' -ForegroundColor Green
    Write-Host 'Quando o painel mostrar Executor online, envie a análise. Ctrl+C encerra o executor.'
    docker run --rm --name $containerName -e JAMAL_WORKER_TOKEN $imageName
    if ($LASTEXITCODE -ne 0) {
        throw 'O container foi encerrado com erro. Confira o log acima.'
    }
}
finally {
    Remove-Item Env:JAMAL_WORKER_TOKEN -ErrorAction SilentlyContinue
    $token = $null
    $secureToken = $null
    Pop-Location
}
