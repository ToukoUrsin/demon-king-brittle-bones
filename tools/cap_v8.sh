#!/bin/bash
# capture film shots one per drun call (each under 10 min); frames are encoded to mp4 on the remote
cd /home/ubuntu/work/personal/hackathons/entries/itchio-migjam-45
for s in ${@:-G0 G1 G2 G3 G4}; do
  DRUN_BACKEND=daytona flock /tmp/hk-migjam45-drun.lock drun --timeout 9 --setup "sudo apt-get install -y ffmpeg >/dev/null 2>&1; npm ci >/dev/null 2>&1 && npm i --no-save playwright@1.57.0 >/dev/null 2>&1 && npx playwright install --with-deps chromium >/dev/null 2>&1" -- sh -c "npx vite build >/dev/null && node tools/film.mjs tools/shots_v8.json $s && ffmpeg -loglevel error -y -framerate 24 -i capture/film/$s/f%04d.png -c:v libx264 -preset slow -crf 12 -pix_fmt yuv420p capture/film/$s.mp4 && ffmpeg -loglevel error -y -i capture/film/$s.mp4 -vf 'fps=2,scale=480:-1,tile=6x4' -frames:v 1 capture/film/${s}_sheet.jpg && rm -f capture/film/$s/f*.png" 2>&1 | grep -v "^drun: \(uploading\|sandbox\)" | tail -4
  mkdir -p /bulk3/runs/hackathons-pipeline/migjam45/v8 && cp capture/film/$s.mp4 capture/film/${s}_sheet.jpg capture/film/$s/sfx.wav /bulk3/runs/hackathons-pipeline/migjam45/v8/ 2>/dev/null && mv /bulk3/runs/hackathons-pipeline/migjam45/v8/sfx.wav /bulk3/runs/hackathons-pipeline/migjam45/v8/${s}_sfx.wav
done
echo CAP DONE
