# MusicNotes2027

Edit the files in `src/`. The score editor, touch keyboard, synth, notation and MIDI/MusicXML encoders are shared JavaScript. The native Tauri 2 entry point is `src-tauri/src/lib.rs`. No server is needed to run a packaged app.

## Everyday development

Run these commands from MusicNotes2027 with Node, npm and a stable Rust toolchain installed.

- `npm ci` installs the locked CLI and test dependencies.
- `npm run build` writes the browser and Tauri assets to `dist/`. It also refreshes the standalone V10 HTML and the embedded HTML in both previous mobile projects. The public iPhone link still points at the iOS project's generated HTML. V7 through V9 remain historical snapshots.
- `npm run dev` opens the desktop app. Run `npm run watch` in a second terminal to rebuild all frontend outputs after edits. Reload to see changes. Rust changes are watched by Tauri.
- `npm test` checks the generated pages match the shared source and tests note entry and MIDI/MusicXML exports at desktop, tablet and phone widths. It uses Microsoft Edge by default. Set MUSICNOTES_BROWSER=chrome for installed Chrome. Browser tests simulate the native bridges.
- `npm run tauri -- build` makes release packages for the current desktop OS.

On the original Windows workstation, run `.\scripts\windows.ps1 dev` to use the private Rust toolchain. The script also accepts build, test, desktop (NSIS installer), and android (ARM64 debug APK). The private toolchain keeps desktop outputs in %LOCALAPPDATA%\MusicNotesTools\target. Other installations use the normal Cargo target directory.

## Platform builds

- Windows needs Visual Studio C++ build tools, the Windows SDK and WebView2.
- macOS needs Xcode and its command line tools. Build there for macOS. Configure signing and notarization before distributing.
- Android needs a current JDK, Android SDK, NDK, and Rust Android targets. Set JAVA_HOME, ANDROID_HOME and NDK_HOME. Run `npm run tauri -- android init` once, then `npm run tauri -- android build --debug --apk --target aarch64`. For a store release configure the existing upload key outside Git and build the release AAB. Keep com.musicnotes2027.keyboard and increment versionCode above every previous upload.
- iPhone and iPad require macOS and Xcode. Run `npm run tauri -- ios init`, choose the Apple development team and run `npm run tauri -- ios dev`. Use `npm run tauri -- ios build` for distribution after signing is configured.
- Regenerate platform projects in src-tauri/gen on each development machine. They contain machine-specific paths. Keep credentials and signing keys outside the repository.

## Release checks

Use a test device before replacing a public package. Open the app offline, enter several notes, play them back, scroll, rotate, cancel an export and save both file formats. Reopen the files in a MIDI player or notation editor. On mobile, Save stores editable scores in IndexedDB on the device. Long-press an entry in Saved scores for selection or use its three-dot menu for export. Export a .musicnotes backup before clearing storage or switching devices. MIDI, MusicXML and 44.1 kHz mono PCM WAV are also available. WAV rendering is limited to ten minutes. File providers may return a URI or only a filename. On desktop use Ctrl/Cmd+O, Ctrl/Cmd+S and Ctrl/Cmd+Shift+S. Drag across keys to pan or use the left grips to reorder keyboard sections. Browser downloads, legacy Android and Swift bridges, and Tauri save dialogs share src/export.js. Tauri can write files chosen in the save dialog and has no blanket filesystem access.

The old Android and Swift wrappers remain available as fallbacks. Building the frontend does not replace the signed public APK, deploy the website or upload to either store.
