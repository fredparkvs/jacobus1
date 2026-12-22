# Sunday Drive

A relaxing neon synthwave cruise in a 70s wedge-shaped classic. Plays in the browser, mostly on phones.

The plan is in [issue #1](../../issues/1).

## Play
Drag left or right anywhere to steer. Hold GO, or use a second finger, to go faster. VIEW switches camera.

## The journey
You start on the California coast at dusk, cross a long bridge, and roll into the desert after about three and a half minutes. The two keep alternating, and the light moves from dusk to night and back every ten minutes.

## Build
    npm install
    npm run build    # writes dist/sunday-drive.html, a single self-contained file
    npm test         # driving, road and quality logic
    npm run e2e      # phone-sized browser run of the built file, offline
