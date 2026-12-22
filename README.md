# Sunday Drive

A relaxing neon synthwave cruise in a 70s wedge-shaped classic. Plays in the browser, mostly on phones.

The plan is in [issue #1](../../issues/1).

## Get it
- **Play in the browser:** https://fredparkvs.github.io/jacobus1/ (live once GitHub Pages is switched on, see below)
- **One file:** `sunday-drive.html` from the [latest release](../../releases/latest). It works offline.

On a phone, share the web link. iPhones and many chat apps only preview HTML attachments and do not run them properly.

**Add to home screen:** open the web link, then use Share, Add to Home Screen (iPhone) or the menu, Add to Home screen (Android).

## Play
Tap TURN THE KEY. Drag left or right anywhere to steer. Hold GO, or use a second finger, to go faster.
Tap the station name for another radio station, VIEW for the bonnet camera and the gear for settings.

Keyboard: arrows or WASD, R radio, C camera, M mute. A standard gamepad also works.

All music is composed live by the game. Nothing is sampled or licensed.

## The journey
You start on the California coast at dusk, cross a long bridge, and roll into the desert after about three and a half minutes. The two keep alternating, and the light moves from dusk to night and back every ten minutes.

## Build
    npm install
    npm run build    # writes dist/sunday-drive.html, a single self-contained file
    npm test         # driving, road, music, traffic and journey logic
    node scripts/render-audio.cjs   # writes each station to WAV and checks levels
    npm run e2e      # phone-sized browser run of the built file, offline
    npm run site     # writes dist-site/, the version that gets hosted
    MINUTES=30 node scripts/soak.cjs   # long drive: errors, stutter and memory

## Publishing
Every push to `main` runs the tests in Chromium and WebKit. A new version number in `package.json` creates a release.

To switch on the web link, once: Settings, General, set the default branch to `main`. Then Settings, Pages, set Source to
GitHub Actions. Then Actions, CI, Run workflow.

## Phone checklist
Try these on at least one iPhone and one Android phone.

1. Open the link from a chat app. The title screen appears and one tap starts driving with sound.
2. Steer with a thumb, hold GO, rotate the phone.
3. Switch to another app and back. The drive and music resume.
4. Drive for ten minutes. It stays smooth and the phone stays comfortably cool.
