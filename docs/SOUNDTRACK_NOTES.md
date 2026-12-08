# Dynamic Soundtrack Analysis & Cues

Offline analysis performed using headless Chromium `AudioContext.decodeAudioData()` paired with Python (`numpy` + `scipy`) 20Hz RMS, low-band (<300Hz) envelope, onset flux, and autocorrelation BPM estimation across all 12 songs in `public/audio/music/`.

Cutscene visual timing (`public/cutscenes/coffee-mug-cutscene.mp4`, 1920x1080, **7.93s**) was measured frame-by-frame:
- `0.0s – 4.3s`: Mug aura charge and purple lightning swirl (`avgLuma ~96-104`)
- `~4.8s`: Vertical golden coffee laser pillar erupts (`avgLuma` surging from `98`)
- `~6.8s – 7.93s`: Full screen whiteout (`avgLuma = 204+`)

## Scene Mapping & Measured Entries

| Scene | Track | Dur (s) | Entry (s) | Loop Bounds | RMS (dBFS) | Gain | Est. BPM | Reasoning |
|---|---|---:|---:|---|---:|---:|---:|---|
| Opening / Main Menu | **Blue Hour** (TXT) | 246.0 | 11.5 | 12.0s – 234.0s | -13.1 | 0.672 | 112 | Skips quiet synth fade (0–8s) straight into warm disco groove at 11.5s. |
| Multiplayer Lobby | **Blue Orangeade** (TXT) | 187.2 | 0.6 | 1.5s – 178.0s | -15.9 | 0.930 | 111 | Immediate bubbly synth groove flowing into the 39s chorus. |
| Multiverse Hub | **Run Away** (TXT) | 219.7 | 7.8 | 8.2s – 204.0s | -17.1 | 1.075 | 129 | Skips -30 dB intro silence and hits the driving guitar motif; resumes previous position on return. |
| Jimmy Jab Basketball | **No Rules** (TXT) | 188.5 | 7.8 | 8.2s – 182.0s | -17.8 | 1.163 | 119 | Enters upbeat groove immediately after quiet intro; +1.163 gain matches louder tracks. |
| Doodleverse Gameplay | **Poppin' Star** (TXT) | 191.8 | 8.0 | 8.2s – 186.0s | -12.7 | 0.644 | 136 | Lighthearted, playful verse after -30 dB intro so sketching stays fun & uncluttered. |
| Doodleverse Reveal / Gallery | **Cat & Dog** (TXT) | 188.3 | 16.2 | 16.5s – 184.0s | -10.3 | 0.550 | 80 | Lands right on the iconic beat drop (+0.1686 jump) as goofy sketches unseal. |
| UNO Stage 1: Opening | **GGUM** (YEONJUN) | 150.2 | 15.5 | 16.0s – 146.0s | -9.7 | 0.550 | 129 | Swaggering beat drops immediately at 15.5s. |
| UNO Stage 2: Mid-Game | **Talk to You** (YEONJUN) | 152.2 | 30.8 | 31.0s – 143.0s | -9.4 | 0.550 | 103 | Locks in from the 28s breath directly into the punchy rock chorus. |
| UNO Stage 3: Chaos | **Nothin' 'Bout Me** (YEONJUN) | 134.3 | 65.5 | 8.0s – 125.0s | -9.6 | 0.550 | 83 | 64s cut drops straight into intense guitar/bass chaos (+0.22 jump / -8.2 dB). |
| UNO Stage 4: Final Showdown | **Good Boy Gone Bad** (TXT) | 190.1 | 47.5 | 48.0s – 184.0s | -12.0 | 0.596 | 132 | Heavy chorus riff hits as players enter Mercy danger or last-card brink. |
| Coffee Mug Awakening | **Sugar Rush Ride** (TXT) | 186.7 | 63.2 | 68.0s – 180.0s | -9.2 | 0.550 | 125 | Build-up (63.2–67.5s) aligns the explosive 68.0s whistle/bass drop (-5.5 dB) with the 4.8s coffee laser eruption, fading out into the 7s whiteout. |
| Universe 99 Finale | **Nap of a Star** (TXT) | 243.0 | 1.5 | 4.0s – 236.0s | -13.1 | 0.676 | 140 | Strictly exclusive to Universe 99. Enters after 1.0s post-whiteout silence with a slow 4.2s fade-in. |
