# Dot-source before building Android on this Windows machine:  . .\scripts\android-env.ps1
# Then build from the ASCII drive alias:  subst S: <repo path>; cd S:\app\android
#
# Why: the Windows user profile path contains a non-ASCII character ("ı"). The JDK
# (AF_UNIX pipes in %TEMP%), the Gradle wrapper and the Android SDK CLI all fail
# on such paths, so every tool path and temp dir is redirected to C:\Android.
$env:JAVA_HOME = "C:\Android\jdk17"
$env:ANDROID_HOME = "C:\Android\Sdk"
$env:ANDROID_USER_HOME = "C:\Android\home\.android"
$env:GRADLE_USER_HOME = "C:\Android\gradle-home"
$env:TEMP = "C:\Android\tmp"
$env:TMP = "C:\Android\tmp"
$env:GRADLE_OPTS = "-Djava.io.tmpdir=C:\Android\tmp -Djdk.net.unixdomain.tmpdir=C:\Android\tmp"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
# Release JS bundling runs Metro under S: but some modules resolve to the real path.
# `subst` prints the target in the console code page (mangles non-ASCII letters), so ask Windows directly.
Add-Type -Namespace Sentinel -Name Dos -MemberDefinition @"
[DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
public static extern uint QueryDosDevice(string lpDeviceName, System.Text.StringBuilder lpTargetPath, uint ucchMax);
"@ -ErrorAction SilentlyContinue
$sb = New-Object System.Text.StringBuilder 1024
if ([Sentinel.Dos]::QueryDosDevice("S:", $sb, 1024) -gt 0 -and $sb.ToString().StartsWith("\??\")) {
  $env:SENTINEL_METRO_EXTRA_ROOT = Join-Path $sb.ToString().Substring(4) "app"
}
