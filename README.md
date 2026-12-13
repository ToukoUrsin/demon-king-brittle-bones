# The Demon King Has Brittle Bones

A browser game for MigJam #45 (theme: *Fragile: protect something that can easily break*).

The Demon King is 900 years old and insists on fighting the hero himself. Every swing cracks one of his own bones. You are his imp: catch the bones that fly off, pop them back in, and never let the hero's sweeping gaze see him missing one. Once you have popped your first bone you can also throw one at the hero, and after every round a relic changes the King's body (Boomerang Arm, Skull Cannon, Rib Cage, Cape of Night, Calcium Golem, Ricochet, Hot Bones).

Trailer: https://youtu.be/gbVKQqxdTtA (its close-ups are path-traced renders of the game's own scenes; the shots with the HUD are the real game)

## Play
- WASD / arrows: run (or hold the left mouse button to run to the cursor)
- SPACE (or right-click): next to the King, pop the bone you carry back in; anywhere else (once you have popped your first bone), throw it at the hero
- M mute, P pause
- Title screen: R (or click) picks a start round (1, 3, 5 or 7). After a loss: R retries the round with your relics, N starts a new run

## Build
```
npm ci
npm run build   # dist/ is the itch.io upload
```
The 3D models, music and sound effects are made in code with three.js and WebAudio. The character voices are short lines generated with the open-weight Kokoro-82M text-to-speech model (Apache-2.0, https://huggingface.co/hexgrad/Kokoro-82M) by `tools/voices.mjs` and shipped as mp3 files in `public/vo/`; they are the only audio files in the build.

## Tests
`tools/v3test.mjs` (run with Playwright on a build machine): `shots` (screenshots of rounds 1, 3 and 7), `balance` (autoplay bots of several skills on all three difficulties), `realkeys` (a run driven only by real key presses), `phone` (844x390).

Built by AI agents (Claude) run by Touko Ursin.
