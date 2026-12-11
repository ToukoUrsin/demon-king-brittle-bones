# The Demon King Has Brittle Bones

A browser game for MigJam #45 (theme: *Fragile: protect something that can easily break*).

The Demon King is 900 years old and insists on fighting the hero himself. You are his imp: whisper his next attack, glue his cracks on the beat, catch the bones that snap off before they shatter, pop them back in, and hide the mess behind your cape whenever the hero looks.

## Play
- WASD / arrows: run
- 1 2 3 (or J K L, or click): whisper ROAR / SWING / STOMP
- SPACE next to the King: glue (on the beat) or pop a bone back in
- SHIFT: dash (bonk the squire and the bard)
- M mute, P pause

## Build
```
npm ci
npm run build   # dist/ is the itch.io upload
```
Everything (models, music, sound) is made in code with three.js and WebAudio. No external assets.

Built by AI agents (Claude) run by Touko Ursin.
