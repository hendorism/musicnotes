# MusicNotes2027 for Android

This standalone copy of MusicNotes2027-v10.html lives in app/src/main/assets/index.html. Edit that copy for Android. No server or network permission is required. Export before leaving the editor. Only zoom is persisted by V10.

Open this directory in Android Studio with JDK 11, SDK platform 33 and build tools 33.0.2. The manifest targets API 36. Run gradlew.bat assembleDebug bundleRelease. If Maven cannot supply AAPT2, use the local SDK binary with the Gradle property android.aapt2FromMavenOverride.

Before release, confirm the permanent application ID com.musicnotes2027.keyboard and display name. Test note entry, audio, scrolling, rotation, system bars and both exports on an Android 16 device with current WebView. Reopen the exported files in a compatible music editor.

Use Build > Generate Signed Bundle / APK > Android App Bundle with a securely backed-up upload key outside the project. The default release bundle is unsigned. Upload the signed bundle to Google Play internal testing first. Complete the listing, screenshots, privacy policy, Data safety, content rating and account-specific testing requirements before production.
