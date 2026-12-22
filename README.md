# Sunday Drive

A relaxing neon synthwave cruise in a 70s wedge-shaped classic. Plays in the browser, mostly on phones.

The plan is in [issue #1](../../issues/1).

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
