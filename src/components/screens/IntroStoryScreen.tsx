import React, { useEffect } from 'react';
import type { PublicRoomState, Seat } from '@shared/types';
import { PERSONALIZATION } from '@/config/personalization';
import { soundEngine } from '@/lib/audio/soundEngine';
import { CheddarSprite, YogurtCupSprite } from '@/components/pixel/PixelProps';

interface IntroStoryScreenProps {
  publicState: PublicRoomState;
  mySeat: Seat;
  onAckIntro: () => void;
}

export const IntroStoryScreen: React.FC<IntroStoryScreenProps> = ({
  publicState,
  mySeat,
  onAckIntro,
}) => {
  const myAck = publicState.introAck[mySeat];
  const partnerAck = publicState.introAck[mySeat === 'host' ? 'guest' : 'host'];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !myAck && document.activeElement?.tagName !== 'BUTTON') {
        soundEngine.playPortalUnlock();
        onAckIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [myAck, onAckIntro]);

  return (
    <main className="relative z-10 max-w-2xl mx-auto px-4 py-10">
      <div className="arcade-panel p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b-2 border-[#09091A] pb-3">
          <span className="font-pixel text-sm uppercase tracking-widest text-[#FFD166]">
            INCIDENT BRIEFING // MULTIVERSE BREACH
          </span>
          <div className="flex items-center gap-2">
            <CheddarSprite size={34} />
            <YogurtCupSprite size={28} />
          </div>
        </div>

        <div className="arcade-panel-dark p-4 sm:p-5 space-y-4">
          {PERSONALIZATION.introDialogue.map((line, idx) => (
            <p
              key={idx}
              className={`text-base sm:text-lg leading-relaxed ${
                idx === 0
                  ? 'font-pixel text-xl text-[#43D9C0]'
                  : idx === PERSONALIZATION.introDialogue.length - 1
                    ? 'text-[#F687B3] font-semibold'
                    : 'text-slate-100'
              }`}
            >
              {line}
            </p>
          ))}
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-300">
            {myAck && !partnerAck
              ? 'You confirmed — waiting for partner to skip/continue...'
              : !myAck && partnerAck
                ? 'Partner is ready! Click Continue to enter the Hub.'
                : 'Both detectives must acknowledge to enter the Multiverse Hub.'}
          </div>
          <button
            type="button"
            disabled={myAck}
            onClick={() => {
              soundEngine.playPortalUnlock();
              onAckIntro();
            }}
            className="arcade-btn btn-energy px-6 py-2.5 font-pixel text-lg w-full sm:w-auto inline-flex items-center justify-center gap-2"
          >
            <span>{myAck ? 'Confirmed ✓' : 'Enter Multiverse Hub →'}</span>
            {!myAck && <kbd className="kbd-hint hidden sm:inline-flex">Enter</kbd>}
          </button>
        </div>
      </div>
    </main>
  );
};
