# Requirements Checklist

## Core & Architecture
- [x] Two real players on separate devices/contexts (no bots, no localStorage sharing, no single-browser pass-and-play)
- [x] Anonymous/lightweight auth with persistent seat recovery token
- [x] Max 2 players per room; 3rd player rejected
- [x] Authoritative server state with version checking, idempotent `actionId`, and atomic updates
- [x] Refresh & temporary disconnect recovery without losing progress
- [x] Centralized personalization config (`src/config/personalization.ts`)
- [x] No service role key or hidden UNO/finale secrets in frontend bundle or responses

## Visual & Audio Direction
- [x] Modern 8-bit/16-bit pixel arcade aesthetic (`#101022`, `#29284F`, `#9067F5`, `#43D9C0`, `#FFD166`, `#F687B3`)
- [x] Pixel display font + clean readable body font
- [x] Original pixel sprites (integer scaled, `crispEdges`), starfield, portals, custom avatars with dynamic moods
- [x] No scanline/CRT filters, no emoji primary graphics, no floating heart backgrounds
- [x] Independent Music/SFX mute & volume controls, reduced motion toggle, pause/recovery modal
- [x] Responsive mobile & desktop layouts with >=44px touch targets & keyboard accessibility

## Experience Flow
- [x] Opening screen ("TWO IDIOTS ACROSS THE MULTIVERSE", "Two players. One brain cell.", Create Universe / Join Universe / Case Number)
- [x] Lobby with 8-char Case Number, invite link copy, 2 avatar slots, ready status, B99 microcopy
- [x] Synchronized intro story (rogue UNO card incident), skippable by mutual agreement
- [x] Multiverse Hub with 4 portals (Jimmy Jab, Doodleverse, UNO: No Mercy, Universe 99 locked), 0/3 fragments, sequential unlock
- [x] Fragment earned after each game regardless of winner

## Game 1: Jimmy Jab Basketball
- [x] Fixed stationary front-facing hoop + basketball on pixel court with Cheddar & yogurt props
- [x] Drag back to aim with dotted trajectory preview, mouse + touch + keyboard controls
- [x] Deterministic 960x540 fixed-step physics; server computes outcome; clients replay animation
- [x] 5 alternating shots each; sudden death on tie (with 3-pair friendly draw cap)
- [x] B99 reactions (NOICE!, TOIT!, VINDICATION!, Hitchcock would be proud)

## Game 2: Doodleverse
- [x] Criminal Sketch Department theme
- [x] 3 rounds: Everyday (30s), Nine-Nine (45s), One Shared Brain Cell (60s, configurable default)
- [x] Responsive canvas, color palette, brush size, eraser, undo, clear confirmation, local draft autosave
- [x] No live stroke streaming; private until both submit or deadline passes
- [x] Evidence folder side-by-side reveal with humorous random labels + 6-image gallery with download

## Game 3: UNO: No Mercy + Surprise Engine
- [x] Official 168-card deck manifest (Numbers 0-9 x80, Skip/Reverse/Draw2 x36, Discard All x12, Skip Everyone/Draw4 x16, Wild Reverse Draw 4/Color Roulette x16, Wild Draw 6/Draw 10 x8)
- [x] 7-card deal, numbered opening discard, draw-until-playable, stacking equal-or-higher penalty, 0/7 hand swaps, Discard All, Skip Everyone, Reverse (2P returns turn), Wild Reverse Draw 4 (2P self-targets & stackable), Color Roulette, UNO call & 2-card catch, 25-card Mercy elimination, deck replenishment
- [x] Hidden opponent cards on wire & in UI
- [x] Zero cheat UI or hints
- [x] Server-only Birthday Surprise Engine: Cheddar Intervention, Captain's Orders, Accio +10, Birthday Tax, Amy's Emergency Binder, VINDICATION!, Birthday Executive Order 99
- [x] Max 2-3 events per match, cooldown, one-time use, deck conservation, synchronized cinematic overlay

## Universe 99 — Home
- [x] Unlocked at 3/3 fragments with portal animation
- [x] Calm star-filled rooftop scene with both pixel avatars, reduced motion/HUD
- [x] Humor-to-sincerity configurable dialogue
- [x] Optional configurable physical letter secret code gate (with host recovery/disable option)
- [x] Music player for replaceable personal song + optional photos/memories/video + sitcom credits
