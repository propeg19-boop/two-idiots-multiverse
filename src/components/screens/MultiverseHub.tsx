import React from 'react';
import { isGameUnlocked } from '@shared/roomEngine';
import type { GameId, PublicRoomState } from '@shared/types';
import { soundEngine } from '@/lib/audio/soundEngine';
import { PixelAvatar } from '@/components/pixel/PixelAvatars';
import { UniverseEmblemIcon } from '@/components/pixel/PixelIcons';
import { PixelPortal } from '@/components/pixel/PixelPortal';

interface MultiverseHubProps {
  publicState: PublicRoomState;
  onEnterGame: (gameId: GameId) => void;
  onEnterDoodleBonus: () => void;
}

const UNIVERSES: Array<{
  id: GameId;
  title: string;
  subtitle: string;
  color: string;
  lipColor: string;
}> = [
  {
    id: 'basketball',
    title: 'JIMMY JAB BASKETBALL',
    subtitle: 'Universe 01 • Rooftop Hoops',
    color: '#FFD166',
    lipColor: '#E0B34A',
  },
  {
    id: 'doodle',
    title: 'DOODLEVERSE',
    subtitle: 'Universe 02 • Sketch Precinct',
    color: '#43D9C0',
    lipColor: '#2EB39D',
  },
  {
    id: 'uno',
    title: 'UNO: NO MERCY',
    subtitle: 'Universe 03 • Card Chaos',
    color: '#F47785',
    lipColor: '#DC5564',
  },
  {
    id: 'finale',
    title: 'UNIVERSE 99',
    subtitle: 'Final Portal • Home',
    color: '#F687B3',
    lipColor: '#DF6394',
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

  return (
    <main className="relative z-10 max-w-[1120px] mx-auto px-4 py-6 sm:py-10 space-y-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <span className="text-xs uppercase tracking-[0.2em] text-[#43D9C0] font-bold">
          MULTIVERSE PORTAL MAP
        </span>
        <h1 className="font-pixel text-3xl sm:text-4xl text-white drop-shadow-[0_3px_0_#09091A]">
          SELECT DESTINATION UNIVERSE
        </h1>
        <p className="text-sm text-slate-200 max-w-2xl mx-auto">
          {publicState.fragments >= 3
            ? 'All 3 Reality Fragments recovered! Universe 99 is open.'
            : `Recover Reality Fragments in sequence (${publicState.fragments}/3 collected). Win or lose, you move forward together.`}
        </p>
      </div>

      {/* Portal Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {UNIVERSES.map((u) => {
          const isCompleted = completed.has(u.id);
          const unlocked = isGameUnlocked(publicState, u.id);
          const status: 'locked' | 'available' | 'completed' = isCompleted
            ? 'completed'
            : unlocked
              ? 'available'
              : 'locked';

          return (
            <button
              key={u.id}
              type="button"
              data-testid={`portal-${u.id}`}
              disabled={!unlocked}
              onClick={() => {
                soundEngine.playPortalUnlock();
                onEnterGame(u.id);
              }}
              className={`arcade-panel p-5 flex flex-col items-center text-center gap-3 min-w-0 transition-transform ${
                unlocked
                  ? 'hover:-translate-y-1 active:translate-y-1 cursor-pointer'
                  : 'opacity-55 cursor-not-allowed'
              }`}
              style={{
                boxShadow: unlocked
                  ? `0 5px 0 ${u.lipColor}, 0 12px 24px rgba(4,4,18,0.6), inset 0 0 0 1.5px ${u.color}88`
                  : undefined,
              }}
            >
              <div className="relative">
                <PixelPortal color={u.color} status={status} size={96} />
                <div className="absolute -top-1 -right-1 p-1.5 rounded-md bg-[#101022] border-2 border-[#09091A]">
                  <UniverseEmblemIcon kind={u.id} size={18} />
                </div>
              </div>

              <div className="space-y-1 min-w-0 w-full">
                <h2 className="font-pixel text-lg text-white leading-snug">{u.title}</h2>
                <p className="text-xs text-slate-300">{u.subtitle}</p>
              </div>

              <span
                className="mt-auto px-3 py-1 rounded-md text-xs font-pixel font-bold tracking-wider uppercase border-2 border-[#09091A]"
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
                      : '#94A3B8',
                }}
              >
                {status === 'completed'
                  ? 'COMPLETED ✓'
                  : status === 'available'
                    ? 'READY • ENTER →'
                    : 'LOCKED'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bonus Mode Strip — Unlocks after Doodleverse */}
      <div className="arcade-panel p-4 flex flex-wrap items-center justify-between gap-4 border-2 border-[#09091A]">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#43D9C0] text-[#09091A] border border-[#09091A] text-[10px] font-pixel font-bold">
              BONUS MODE
            </span>
            <h2 className="font-pixel text-lg text-[#FFD166]">
              DOODLEVERSE: LIVE DRAW & GUESS
            </h2>
          </div>
          <p className="text-xs text-slate-300">
            {completed.has('doodle')
              ? 'Mutually pick a category — one draws a secret word live across both screens while the other guesses!'
              : 'Complete Universe 02 (Doodleverse) to unlock live multiplayer Draw & Guess!'}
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
              : 'btn-slate opacity-75 text-slate-100 cursor-not-allowed'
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
        <span className="text-xs font-pixel text-[#43D9C0]">COOL. COOL COOL COOL.</span>
      </div>
    </main>
  );
};
