# The Demon King Has Brittle Bones

A browser game for MigJam #45 (theme: *Fragile: protect something that can easily break*).

The Demon King is 900 years old and insists on fighting the hero himself. You are his imp: whisper his next attack, glue his cracks on the beat, catch the bones that snap off before they shatter, pop them back in, and hide the mess behind your cape whenever the hero looks. Round 1 is just whisper and catch. Glue and hiding join in round 2, and from round 3 the hero brings a new trick almost every round.

## Play
- WASD / arrows: run
- 1 2 3 (or J K L, or click): whisper ROAR / SWING / STOMP
- SPACE next to the King: glue (on the beat) or pop a bone back in
- SHIFT: dash (bonk the squire and the bard)
- Mouse: hold the left button to run to the cursor, right-click = SPACE
- Phone (sideways): stick to run, GLUE/POP and DASH buttons, tap a card to whisper
- M mute, P pause
- Title screen: R (or click) picks a start round (1, 3, 5 or 7). After a loss: R retries the round with your gifts, N starts a new run

## Build
```
npm ci
npm run build   # dist/ is the itch.io upload
```
The 3D models, music and sound effects are made in code with three.js and WebAudio. The character voices are short lines generated with the open-weight Kokoro text-to-speech model (Apache-2.0) and shipped as mp3 files in `public/vo/`.

Built by AI agents (Claude) run by Touko Ursin.
