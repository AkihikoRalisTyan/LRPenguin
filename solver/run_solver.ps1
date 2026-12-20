param(
  [ValidateSet('bench', 'solve', 'book')]
  [string]$Mode = 'bench',
  [string]$Opening = 'D5:4:1',
  [int]$Threads = 12,
  [int]$TTMB = 2048,
  [int]$Depth = 12,
  [int]$MaxTurn = 24
)

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = Join-Path $dir 'lrp_solver.exe'
$src = Join-Path $dir 'lrp_solver.cpp'

if (!(Test-Path $exe) -or ((Get-Item $src).LastWriteTime -gt (Get-Item $exe).LastWriteTime)) {
  Write-Host "Compiling lrp_solver.cpp with g++ -O3 -march=native..." -ForegroundColor Cyan
  & g++ -O3 -march=native -std=c++20 -pthread $src -o $exe
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Push-Location $dir
try {
  & $exe --mode $Mode --opening $Opening --threads $Threads --tt-mb $TTMB --depth $Depth --max-turn $MaxTurn
} finally {
  Pop-Location
}
