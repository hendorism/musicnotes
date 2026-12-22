# MusicNotes2027 for iPhone and iPad

Open MusicNotes2027.xcodeproj on a Mac with Xcode. Choose the MusicNotes scheme and an iPhone or iPad simulator, then press Command-R. The deployment target is iOS 16. No external packages or server are required.

For a physical device, select the MusicNotes target, open Signing & Capabilities and choose your Apple development team. The proposed bundle ID is com.musicnotes2027.keyboard. If unavailable, replace it with a unique ID owned by your team. Select your connected device and run. For other testers, archive the signed app and distribute it through TestFlight.

The app bundles MusicNotes/index.html. Save stores scores in the local library. Export a .musicnotes backup to Files before removing the app. Test note entry, playback, scrolling, rotation, keyboard visibility, staff removal and custom durations. Export both score.mid and score.musicxml, then reopen them in a notation editor. Check cancellation and re-export on both iPhone and iPad.

The editor was smoke-tested in a desktop browser with a simulated export handler. Native compilation, device audio, the Files picker and signing still need verification in Xcode.
