# Run from MusicNotes2027. Prefer this machine's private toolchain if available.
param([ValidateSet("dev","desktop","android","test","build")][string]$Task="dev")
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot)
$tools = Join-Path $env:LOCALAPPDATA "MusicNotesTools"
if (Test-Path "$tools\cargo\bin\cargo.exe") {
    $env:CARGO_HOME = "$tools\cargo"
    $env:RUSTUP_HOME = "$tools\rustup"
    $env:CARGO_TARGET_DIR = "$tools\target"
    $env:Path = "$env:CARGO_HOME\bin;$env:Path"
}
if (!(Test-Path "node_modules\.bin\tauri.cmd")) {
    npm.cmd ci
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
}
switch ($Task) {
    "android" {
        $jdk = Get-ChildItem "$tools\jdk-21*" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($jdk) { $env:JAVA_HOME = $jdk.FullName }
        if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
        if (!$env:NDK_HOME) {
            $env:NDK_HOME = (Get-ChildItem "$env:ANDROID_HOME\ndk" -Directory | Sort-Object Name -Descending | Select-Object -First 1).FullName
        }
        if (!(Test-Path "src-tauri\gen\android\gradlew.bat")) {
            npm.cmd run tauri -- android init --ci
            if ($LASTEXITCODE) { exit $LASTEXITCODE }
        }
        npm.cmd run tauri -- android build --debug --apk --target aarch64 --ci
    }
    "desktop" { npm.cmd run tauri -- build --bundles nsis --ci }
    default { npm.cmd run $Task }
}
exit $LASTEXITCODE
