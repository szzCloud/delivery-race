# Parcel Panga
**Play: https://szzcloud.github.io/delivery-race/**

![Parcel Panga](preview.jpg)

Scooter races through a small cartoon Mumbai, for up to six delivery riders on phones or computers. One player creates a room and sends the invite; everyone else opens it and joins. There is no server to pay for.

- **Lap race**: four wide, winding circuits with giant jumps, air tricks, drift turbos, potholes, swinging JCBs, road rollers, Mummy's giant chappal and people who leap out of your way
- **Powers**: coconuts that bounce off walls, a chappal that chases, a giant rolling potato, a ghost that freezes the leaders, grow, shrink, make everyone dance, and more
- **One parcel** and **Keep it**: free roaming over the whole city, everyone after the same parcel
- **Comebacks**: riders behind get a little more speed and stronger powers, the police stop a runaway leader, and a VIP convoy picks up anyone left far behind

## Working on it
`npm install && node build.mjs` makes `index.html`, the one self-contained file that GitHub Pages serves, and `dist/solo.html`, a copy without rooms.

- `src/memes.js` the line for each funny moment, and players' own clips: up to 5 seconds, shrunk to Opus or AAC, kept on the device. The built-in pack covers all 47 events. See [audio credits](AUDIO.md) for the sources and replacement instructions
- `src/track.js` the race circuits; `src/city.js` the free roaming city, traffic, train, route finding; `src/sim.js` riding, drifting, crashes, powers, AI riders
- `src/main.js` rooms, races, comebacks, controls, screens; `src/net.js` and `src/relay.js` connections between players
- The look: `src/shade.js` light and surfaces, `src/sky.js` skies and skylines, `src/post.js` bloom, contrast, colour and speed blur; the weathers are `MOODS` in `src/world.js`. A phone that can't keep up drops detail in the order of `STEPS` in `src/main.js`
- `src/world.js`, `src/raceworld.js`, `src/town.js`, `src/people.js`, `src/fxs.js`, `src/rider.js`, `src/models.js`, `src/gfx.js`, `src/textures.js` graphics; `src/tex/` pictures
- Traffic and the train depend only on the match clock, so every phone sees them in the same place. Each phone runs its own rider; the host's phone runs the AI riders and keeps score.
- Raise `VERSION` in `src/net.js` when a change stops old and new copies from playing together.

Run `node audiotest.mjs` with Playwright and Chromium installed to check all 61 sounds, previews, local replacements, and race playback. Set `CHROMIUM_PATH` to use a local Chromium binary.

Tests need Playwright: `racetest.mjs [circuit] [WxH] [mood]` rides a full AI race, `shot.mjs` rides the free roaming mode, and `nettest.mjs` plays three people in one room, one of them on the backup route (also needs `aedes` and `ws`).
