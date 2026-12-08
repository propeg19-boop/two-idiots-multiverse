import React, { useState } from 'react';
import { isGameUnlocked } from '@shared/roomEngine';
import type { GameId, PublicRoomState } from '@shared/types';
import { soundEngine } from '@/lib/audio/soundEngine';
import { PixelAvatar } from '@/components/pixel/PixelAvatars';
import { UniverseEmblemIcon } from '@/components/pixel/PixelIcons';
import { PixelPortal } from '@/components/pixel/PixelPortal';
import {
  BalloonArchSprite,
  CheddarSprite,
  CoffeeMugFragmentSprite,
  GoldenSnitchSprite,
  SortingHatSprite,
  YogurtCupSprite,
} from '@/components/pixel/PixelProps';

interface MultiverseHubProps {
  publicState: PublicRoomState;
  onEnterGame: (gameId: GameId) => void;
  onEnterDoodleBonus: () => void;
}

interface MapLandmark {
  id: string;
  label: string;
  tag: string;
  quote: string;
  positionClass: string;
}

const LANDMARKS: MapLandmark[] = [
  {
    id: 'cheddar',
    label: 'Cheddar',
    tag: 'B99 Precinct Boy',
    quote: 'Cheddar says: "You are not some common mug. You are the cosmic Reality Mug!"',
    positionClass: 'lg:top-[16%] lg:left-[8%]',
  },
  {
    id: 'sorting-hat',
    label: 'Sorting Hat',
    tag: 'HP Easter Egg',
    quote:
      'Sorting Hat verdict: "Hmm... extreme chaos, questionable UNO ethics, deep romance... definitely PRECINCT 99!"',
    positionClass: 'lg:top-[12%] lg:left-[47%]',
  },
  {
    id: 'balloon-arch',
    label: 'Balloon Arch',
    tag: 'Holt Approved',
    quote:
      'Captain Holt: "Look at that magnificent balloon arch. I birthed her from stars and mild dry humor."',
    positionClass: 'lg:bottom-[15%] lg:left-[28%]',
  },
  {
    id: 'yogurt',
    label: "Terry's Yogurt",
    tag: 'B99 Fuel',
    quote: 'Terry Jeffords: "Terry loves full-fat mango yogurt AND Terry loves cooperative teamwork!"',
    positionClass: 'lg:bottom-[16%] lg:right-[29%]',
  },
  {
    id: 'snitch',
    label: 'Golden Snitch',
    tag: 'Seeker Trial',
    quote:
      'Harry Potter Lore: "Unlike Quidditch, both detectives earn a Coffee Mug fragment no matter who wins!"',
    positionClass: 'lg:top-[14%] lg:right-[7%]',
  },
];

const STATIONS: Array<{
  id: GameId;
  stepNum: string;
  title: string;
  loreSubtitle: string;
  mugLabel: string;
  color: string;
  lipColor: string;
  nodePositionClass: string;
}> = [
  {
    id: 'basketball',
    stepNum: '01',
    title: 'JIMMY JAB ROOFTOP',
    loreSubtitle: 'Nine-Nine Hoops • Accio Swish',
    mugLabel: 'Shard 01: Handle',
    color: '#FFD166',
    lipColor: '#E0B34A',
    nodePositionClass: 'lg:col-start-1 lg:row-start-2',
  },
  {
    id: 'doodle',
    stepNum: '02',
    title: 'ROOM OF SKETCHING',
    loreSubtitle: 'Doodleverse • Evidence Locker',
    mugLabel: 'Shard 02: Heart Steam',
    color: '#43D9C0',
    lipColor: '#2EB39D',
    nodePositionClass: 'lg:col-start-2 lg:row-start-1',
  },
  {
    id: 'uno',
    stepNum: '03',
    title: 'AZKABAN UNO TABLE',
    loreSubtitle: 'No Mercy • Forbidden +10 Spells',
    mugLabel: 'Shard 03: Galaxy Cup',
    color: '#F47785',
    lipColor: '#DC5564',
    nodePositionClass: 'lg:col-start-3 lg:row-start-2',
  },
  {
    id: 'finale',
    stepNum: '99',
    title: 'PLATFORM 9¾ → UNIVERSE 99',
    loreSubtitle: 'Final Portal • Assembled Home',
    mugLabel: 'Full Coffee Mug',
    color: '#F687B3',
    lipColor: '#DF6394',
    nodePositionClass: 'lg:col-start-4 lg:row-start-1',
  },
];

export const MultiverseHub: React.FC<MultiverseHubProps> = ({
  publicState,
  onEnterGame,
  onEnterDoodleBonus,
}) => {
  const host = publicState.players.host;
  const guest = publicState.players.guest;
  const completed = new Set(publicState.completedGames);
  const [selectedLandmark, setSelectedLandmark] = useState<MapLandmark | null>(null);
  const [mugModalOpen, setMugModalOpen] = useState(false);

  const renderLandmarkIcon = (id: string) => {
    switch (id) {
      case 'cheddar':
        return <CheddarSprite size={38} />;
      case 'sorting-hat':
        return <SortingHatSprite size={38} />;
      case 'balloon-arch':
        return <BalloonArchSprite size={46} />;
      case 'yogurt':
        return <YogurtCupSprite size={34} />;
      default:
        return <GoldenSnitchSprite size={38} />;
    }
  };

  return (
    <main className="relative z-10 max-w-[1140px] mx-auto px-3 sm:px-4 py-5 sm:py-8 space-y-6">
      {/* Map Header + Coffee Mug Progress Tracker */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#9067F5] text-white border border-[#09091A] text-[10px] font-pixel font-bold tracking-widest">
              MARAUDER&apos;S CASE MAP
            </span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#43D9C0] font-bold">
              I Solemnly Swear It&apos;s Cool Cool Cool
            </span>
          </div>
          <h1 className="font-pixel text-2xl sm:text-4xl text-white drop-shadow-[0_3px_0_#09091A]">
            MULTIVERSE EXPEDITION PATH
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
            {publicState.fragments >= 3
              ? 'All 3 Coffee Mug shards merged! Platform 9¾ → Universe 99 is open.'
              : `Follow the cosmic path to recover 3 Coffee Mug shards (${publicState.fragments}/3 collected). Tap map icons for B99 & Wizarding secrets!`}
          </p>
        </div>

        {/* Interactive Coffee Mug Blueprint Pill */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playSpecialCard();
            setMugModalOpen(true);
          }}
          className="arcade-panel px-3.5 py-2 flex items-center gap-3 hover:-translate-y-0.5 transition-transform cursor-pointer border-2 border-[#FFD166]/65"
        >
          <CoffeeMugFragmentSprite collected={publicState.fragments >= 1} size={34} />
          <div className="text-left">
            <div className="text-[10px] uppercase tracking-wider text-[#F687B3] font-bold">
              Reality Coffee Mug
            </div>
            <div className="font-pixel text-sm text-[#FFD166]">
              {publicState.fragments}/3 Shards → Inspect
            </div>
          </div>
        </button>
      </div>

      {/* Interactive Winding Cosmic Path Map */}
      <section
        aria-label="Interactive Multiverse Path Map"
        className="arcade-panel relative p-4 sm:p-6 overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 25%, rgba(67,217,192,0.12), transparent 45%), radial-gradient(circle at 80% 75%, rgba(246,135,179,0.14), transparent 50%), linear-gradient(180deg, #161530 0%, #101022 100%)',
        }}
      >
        {/* Subtle Marauder's parchment-grid constellation overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,209,102,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,209,102,0.22) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        {/* Desktop Winding SVG Path Connectors behind the 4 stations */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 380"
          preserveAspectRatio="none"
          className="hidden lg:block pointer-events-none absolute inset-0 w-full h-full"
        >
          {/* Path 01 (bottom-left) -> 02 (top-mid-left) */}
          <path
            d="M 140 280 C 210 280, 260 110, 380 110"
            fill="none"
            stroke={completed.has('basketball') ? '#FFD166' : '#475569'}
            strokeWidth="5"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />
          {/* Path 02 (top-mid-left) -> 03 (bottom-mid-right) */}
          <path
            d="M 390 110 C 490 110, 520 280, 625 280"
            fill="none"
            stroke={completed.has('doodle') ? '#43D9C0' : '#475569'}
            strokeWidth="5"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />
          {/* Path 03 (bottom-mid-right) -> 99 (top-right) */}
          <path
            d="M 635 280 C 745 280, 775 110, 865 110"
            fill="none"
            stroke={completed.has('uno') ? '#F687B3' : '#475569'}
            strokeWidth="5"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />
        </svg>

        {/* Staggered 4-Station Cosmic Path Grid (2 rows on desktop, vertical path on mobile) */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-4 lg:gap-5 items-center py-2">
          {STATIONS.map((u, idx) => {
            const isCompleted = completed.has(u.id);
            const unlocked = isGameUnlocked(publicState, u.id);
            const status: 'locked' | 'available' | 'completed' = isCompleted
              ? 'completed'
              : unlocked
                ? 'available'
                : 'locked';

            return (
              <div key={u.id} className={`relative ${u.nodePositionClass}`}>
                {/* Mobile connector arrow between sequential nodes */}
                {idx > 0 && (
                  <div
                    aria-hidden="true"
                    className="lg:hidden flex justify-center -mt-2 mb-1 text-xs font-pixel text-[#43D9C0]"
                  >
                    ↓
                  </div>
                )}

                <button
                  type="button"
                  data-testid={`portal-${u.id}`}
                  disabled={!unlocked}
                  onClick={() => {
                    soundEngine.playPortalUnlock();
                    onEnterGame(u.id);
                  }}
                  className={`arcade-panel w-full p-4 flex flex-col items-center text-center gap-2.5 min-w-0 transition-transform ${
                    unlocked
                      ? 'hover:-translate-y-1.5 active:translate-y-1 cursor-pointer'
                      : 'opacity-65 cursor-not-allowed'
                  }`}
                  style={{
                    boxShadow: unlocked
                      ? `0 5px 0 ${u.lipColor}, 0 12px 24px rgba(4,4,18,0.65), inset 0 0 0 1.5px ${u.color}88`
                      : undefined,
                  }}
                >
                  {/* Top Station Number + Coffee Mug Shard Indicator */}
                  <div className="w-full flex items-center justify-between text-[10px] font-pixel">
                    <span
                      className="px-2 py-0.5 rounded border border-[#09091A]"
                      style={{ backgroundColor: u.color, color: '#09091A' }}
                    >
                      STOP {u.stepNum}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-200">
                      <CoffeeMugFragmentSprite
                        collected={isCompleted || (u.id === 'finale' && publicState.fragments >= 3)}
                        color={u.color}
                        size={16}
                      />
                      <span>{u.mugLabel}</span>
                    </span>
                  </div>

                  <div className="relative my-1">
                    <PixelPortal color={u.color} status={status} size={86} />
                    <div className="absolute -top-1 -right-1 p-1.5 rounded-md bg-[#101022] border-2 border-[#09091A]">
                      <UniverseEmblemIcon kind={u.id} size={16} />
                    </div>
                  </div>

                  <div className="space-y-0.5 min-w-0 w-full">
                    <h2 className="font-pixel text-base sm:text-lg text-white leading-snug">
                      {u.title}
                    </h2>
                    <p className="text-[11px] text-slate-300">{u.loreSubtitle}</p>
                  </div>

                  <span
                    className="mt-1 px-3 py-1 rounded-md text-[11px] font-pixel font-bold tracking-wider uppercase border-2 border-[#09091A]"
                    style={{
                      backgroundColor:
                        status === 'completed'
                          ? '#FFD166'
                          : status === 'available'
                            ? u.color
                            : '#1B1A38',
                      color:
                        status === 'completed' || status === 'available'
                          ? '#09091A'
                          : '#CBD5E1',
                    }}
                  >
                    {status === 'completed'
                      ? 'SHARD COLLECTED ✓'
                      : status === 'available'
                        ? 'TRAVEL HERE →'
                        : 'LOCKED'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Interactive Map Landmarks Strip (B99 + Harry Potter Secrets) */}
        <div className="relative z-10 mt-5 pt-4 border-t-2 border-dashed border-[#FFD166]/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-pixel text-[#FFD166] tracking-wider">
              ✨ INTERACTIVE MAP LANDMARKS (TAP TO INSPECT):
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {LANDMARKS.map((lm) => {
                const active = selectedLandmark?.id === lm.id;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    data-testid={`landmark-${lm.id}`}
                    onClick={() => {
                      soundEngine.playSpecialCard();
                      setSelectedLandmark(lm);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border-2 border-[#09091A] bg-[#1B1A38] hover:bg-[#29284F] transition-transform hover:-translate-y-0.5 cursor-pointer flex items-center gap-2 ${
                      active ? 'ring-2 ring-[#FFD166]' : ''
                    }`}
                  >
                    {renderLandmarkIcon(lm.id)}
                    <div className="text-left leading-tight">
                      <div className="text-[10px] font-pixel text-white">{lm.label}</div>
                      <div className="text-[9px] text-[#43D9C0] font-semibold">{lm.tag}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedLandmark && (
            <div
              data-testid="landmark-quote-box"
              className="arcade-panel-paper p-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-[#4A3525]"
            >
              <div>
                <span className="font-pixel font-bold uppercase mr-2">
                  [{selectedLandmark.tag}]
                </span>
                <span>{selectedLandmark.quote}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLandmark(null)}
                className="px-2 py-0.5 rounded bg-[#4A3525] text-white text-[10px] font-pixel shrink-0"
              >
                Hide
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Side Quest Trail: Marauder's Draw & Guess Bonus Mode */}
      <div className="arcade-panel p-4 flex flex-wrap items-center justify-between gap-4 border-2 border-[#09091A]">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#43D9C0] text-[#09091A] border border-[#09091A] text-[10px] font-pixel font-bold">
              SECRET SIDE TRAIL
            </span>
            <h2 className="font-pixel text-lg text-[#FFD166]">
              MARAUDER&apos;S LIVE DRAW &amp; GUESS
            </h2>
          </div>
          <p className="text-xs text-slate-300">
            {completed.has('doodle')
              ? 'Legilimency unlocked! Mutually pick a category — one draws a secret word live while the other guesses.'
              : 'Complete Stop 02 (Room of Sketching / Doodleverse) to unlock this bonus side-trail!'}
          </p>
        </div>

        <button
          type="button"
          data-testid="portal-doodle-bonus"
          disabled={!completed.has('doodle')}
          onClick={() => {
            soundEngine.playPortalUnlock();
            onEnterDoodleBonus();
          }}
          className={`arcade-btn px-5 py-2.5 font-pixel text-sm ${
            completed.has('doodle')
              ? 'btn-energy'
              : 'btn-slate opacity-85 text-slate-100 cursor-not-allowed'
          }`}
        >
          {completed.has('doodle') ? 'Enter Draw & Guess 🎨' : 'Locked (Beat Doodleverse)'}
        </button>
      </div>

      {/* Bottom Detective Strip */}
      <div className="arcade-panel-dark p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {host && <PixelAvatar avatarId={host.avatarId} mood="happy" size={44} />}
          {guest && <PixelAvatar avatarId={guest.avatarId} mood="happy" size={44} />}
          <div className="text-xs sm:text-sm text-slate-200 min-w-0">
            <span className="font-bold text-[#FFD166]">Latest Precinct Log: </span>
            <span>{publicState.lastNotification ?? 'Ready for portal jump.'}</span>
          </div>
        </div>
        <span className="text-xs font-pixel text-[#43D9C0]">MISCHIEF MANAGED • NINE-NINE!</span>
      </div>

      {/* Reality Fragment Coffee Mug Preview Modal */}
      {mugModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#070714]/85 flex items-center justify-center p-4">
          <div className="arcade-panel max-w-md w-full p-5 text-center space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-pixel text-[#F687B3] tracking-widest">
                REALITY FRAGMENT COFFEE MUG ({publicState.fragments}/3)
              </span>
              <button
                type="button"
                onClick={() => setMugModalOpen(false)}
                className="arcade-btn btn-slate px-2.5 py-1 min-h-[30px] text-xs"
              >
                Close
              </button>
            </div>
            <img
              src="/cutscenes/coffee-mug-fragment.jpg"
              alt="Reality Fragment Coffee Mug Concept"
              className="w-full rounded-xl border-2 border-[#FFD166]"
            />
            <p className="text-xs text-slate-200">
              A cup assembled from scattered pieces of a shared reality — tastes better when
              you&apos;re together. Complete all 3 stops to assemble it!
            </p>
          </div>
        </div>
      )}
    </main>
  );
};
