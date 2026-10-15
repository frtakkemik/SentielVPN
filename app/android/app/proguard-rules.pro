# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# --- Sentinel VPN ---
# JNI entry points are resolved by class + method name (Java_<package>_<Class>_<method>),
# so the tunnel backends must keep their names. Keep the whole backend packages: they are
# small and reflection-free, and a renamed class here means a tunnel that cannot start.
-keep class com.wireguard.android.backend.** { *; }
-keep class com.wireguard.android.util.SharedLibraryLoader { *; }
-keep class org.amnezia.awg.GoBackend { *; }
-keep class org.amnezia.awg.backend.** { *; }
-keep class org.amnezia.awg.util.SharedLibraryLoader { *; }
