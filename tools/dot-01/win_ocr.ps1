# Internal pipe only. Windows PowerShell provides the .NET WinRT bridge.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$engineType = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$bitmapType = [Windows.Graphics.Imaging.SoftwareBitmap,Windows.Foundation,ContentType=WindowsRuntime]
$gray = [Windows.Graphics.Imaging.BitmapPixelFormat,Windows.Foundation,ContentType=WindowsRuntime]::Gray8
$resultType = [Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and
        $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation' + [char]96 + '1'
} | Select-Object -First 1
$wait = $asTask.MakeGenericMethod($resultType)
$engine = $engineType::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) { exit 1 }
while ($null -ne ($line = [Console]::ReadLine())) {
    $bitmap = $null
    try {
        $w, $h, $body = $line.Split(' ')
        $bitmap = $bitmapType::new($gray, [int]$w, [int]$h)
        $bytes = [Convert]::FromBase64String($body)
        $bitmap.CopyFromBuffer([System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions]::AsBuffer($bytes))
        $job = $wait.Invoke($null, @($engine.RecognizeAsync($bitmap)))
        if (-not $job.Wait(10000)) { throw 'Recognition timeout' }
        $result = $job.GetAwaiter().GetResult()
        $lines = @($result.Lines | ForEach-Object { $_.Text })
        [Console]::WriteLine((ConvertTo-Json -Compress -InputObject $lines))
    } catch {
        [Console]::WriteLine('null')
    } finally {
        if ($null -ne $bitmap) { $bitmap.Dispose() }
    }
}
