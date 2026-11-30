Get-ChildItem -Path src/components -Recurse -Filter '*.tsx' | ForEach-Object {
  $content = Get-Content $_.FullName -Raw
  $content = $content -replace "from '\.\./store/", "from '../../store/"
  $content = $content -replace "from '\.\./simulation/", "from '../../simulation/"
  $content = $content -replace "from '\.\./types'", "from '../../types'"
  Set-Content -Path $_.FullName -Value $content -NoNewline
}
Write-Host "Done fixing imports"
