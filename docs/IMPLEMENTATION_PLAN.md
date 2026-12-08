# Implementation Plan & Folder Structure

## Folder Structure

```text
two-idiots-multiverse/
├── shared/                        # Pure TypeScript authoritative game engines & contracts
│   ├── types.ts                   # Room, Player, Phase, ActionEnvelope, SanitizedState contracts
│   ├── personalization.ts         # Default configurable content schema & defaults
│   ├── uno/
│   │   ├── deck.ts                # Official 168-card UNO Show 'Em No Mercy manifest
│   │   ├── rules.ts               # Pure deterministic No Mercy reducer & validation
│   │   └── surprises.ts           # Server-only Birthday Surprise Engine (hidden events + EO99)
│   ├── basketball/
│   │   └── simulation.ts          # Fixed-step deterministic 960x540 basketball physics & scoring
│   ├── doodle/
│   │   └── rounds.ts              # 3-round prompt selection, deadlines, funny labels
│   ├── finale/
│   │   └── state.ts               # Unlock verification & beat progression
│   └── roomEngine.ts              # Top-level authoritative room & game lifecycle reducer
├── server/
│   └── localAuthoritativeServer.ts # Vite dev/preview middleware running shared/roomEngine over HTTP + SSE
├── supabase/
│   ├── migrations/
│   │   ├── 001_schema.sql         # rooms, room_players, public_state, private_state, player_state, actions
│   │   ├── 002_rls.sql            # Strict Row-Level Security policies
│   │   ├── 003_rpc.sql            # Atomic compare-and-swap commit RPC & room creation/join RPCs
│   │   └── 004_storage.sql        # Private buckets for doodle drawings & finale media
│   └── functions/
│       └── game-action/
│           └── index.ts           # Edge Function executing authenticated actions via shared engine
├── src/
│   ├── config/
│   │   └── personalization.ts     # Centralized user-editable text, avatars, prompts, finale media
│   ├── theme/
│   │   ├── tokens.css             # Design tokens, pixel typography, reduced motion rules
│   │   └── theme.ts               # Programmatic theme constants
│   ├── lib/
│   │   ├── audio/
│   │   │   └── soundEngine.ts     # Web Audio chiptune SFX & background music controller
│   │   ├── multiplayer/
│   │   │   ├── transport.ts       # MultiplayerTransport interface
│   │   │   ├── localTransport.ts  # HTTP + SSE client for local authoritative server
│   │   │   ├── supabaseTransport.ts # Supabase Auth + Edge Function + Realtime + Storage client
│   │   │   └── useRoomSession.ts  # React hook managing identity, seat token, optimistic guard & reconnect
│   │   └── supabase/
│   │       └── client.ts          # Safe browser Supabase client (anon key only)
│   ├── components/
│   │   ├── pixel/                 # Original 16x16 / 32x32 / 48x48 pixel-art SVGs & backdrops
│   │   │   ├── Starfield.tsx
│   │   │   ├── PixelPortal.tsx
│   │   │   ├── PixelAvatars.tsx
│   │   │   ├── PixelProps.tsx     # Cheddar, Yogurt cup, Balloon arch, Evidence folder, Parchment
│   │   │   └── UnoCardSprite.tsx  # Crisp original pixel-arcade UNO No Mercy card graphics
│   │   ├── ui/                    # Reusable arcade panels, buttons, HUD, modals, sound controls
│   │   └── screens/               # Opening, Lobby, IntroStory, MultiverseHub
│   └── games/
│       ├── basketball/            # Jimmy Jab Basketball Canvas + HUD + controls
│       ├── doodle/                # Doodleverse Canvas + tools + Evidence Reveal + Gallery
│       ├── uno/                   # UNO No Mercy Table + Hand + Color Picker + Surprise Overlay
│       └── finale/                # Universe 99 Rooftop + Letter Gate + Music Player + Credits
├── tests/
│   ├── unit/                      # Vitest unit tests (UNO 168 deck, rules, surprises, basketball, roomEngine)
│   └── e2e/                       # Playwright two-context multiplayer E2E tests
└── docs/
    ├── IMPLEMENTATION_PLAN.md
    ├── REQUIREMENTS_CHECKLIST.md
    ├── DB_SCHEMA.md
    └── DEPLOYMENT_GUIDE.md
```
