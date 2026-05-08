# Exports non-empty tables from local SQL Server (restored ReallifeEnterprises_DB)
# to CSV files in migration/db/data/. The companion script convert_data.js then
# generates a single MySQL INSERT script.
#
# Usage:  powershell -ExecutionPolicy Bypass -File migration/db/export_data.ps1
#
# Requires: bcp.exe (ships with SQL Server Client SDK), Windows auth to local DB

$ErrorActionPreference = 'Stop'
$instance = '.\MSSQLSERVER01'
$database = 'ReallifeEnterprises_DB'
$outDir   = Join-Path $PSScriptRoot 'data'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

# Tables with at least one row, derived from sys.partitions
$tables = & sqlcmd -S $instance -E -d $database -h -1 -W -Q `
    "SELECT t.name FROM sys.tables t JOIN sys.partitions p ON t.object_id=p.object_id WHERE p.index_id IN (0,1) AND p.rows > 0 ORDER BY t.name" `
    | Where-Object { $_ -and $_ -notmatch 'rows affected' }

foreach ($t in $tables) {
    $tname = $t.Trim()
    if (-not $tname) { continue }
    $csv = Join-Path $outDir "$tname.tsv"
    Write-Host "Exporting $tname -> $csv"
    # -c char mode, -t tab separator, -r newline, -T trusted Windows auth
    # Quote table with [] in case of reserved names
    & bcp "[$database].dbo.[$tname]" out $csv -S $instance -T -c -t "`t" -r "`n" -k | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "bcp failed for $tname"
    }
}

# Also write the column ordering so convert_data.js builds correct INSERT lists
$colMap = & sqlcmd -S $instance -E -d $database -h -1 -W -s "`t" -Q `
    "SELECT t.name, c.name FROM sys.tables t JOIN sys.columns c ON c.object_id=t.object_id WHERE EXISTS (SELECT 1 FROM sys.partitions p WHERE p.object_id=t.object_id AND p.index_id IN (0,1) AND p.rows > 0) ORDER BY t.name, c.column_id" `
    | Where-Object { $_ -and $_ -notmatch 'rows affected' }
$colMap | Out-File -FilePath (Join-Path $outDir '_columns.tsv') -Encoding utf8

Write-Host "Done. Run: node migration/db/convert_data.js"
