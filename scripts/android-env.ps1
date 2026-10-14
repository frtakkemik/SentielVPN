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
