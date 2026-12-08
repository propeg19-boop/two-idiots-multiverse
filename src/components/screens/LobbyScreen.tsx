import React, { useEffect, useState } from 'react';
import type { PublicRoomState, Seat } from '@shared/types';
import { soundEngine } from '@/lib/audio/soundEngine';
import { PixelAvatar } from '@/components/pixel/PixelAvatars';
import { BalloonArchSprite } from '@/components/pixel/PixelProps';

interface LobbyScreenProps {
  publicState: PublicRoomState;
  mySeat: Seat;
  onToggleReady: (ready: boolean) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  publicState,
  mySeat,
  onToggleReady,
}) => {
  const [copied, setCopied] = useState(false);
  const host = publicState.players.host;
  const guest = publicState.players.guest;
  const me = publicState.players[mySeat];

  const inviteUrl = `${window.location.origin}/?case=${encodeURIComponent(publicState.caseNumber)}`;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && guest && document.activeElement?.tagName !== 'BUTTON') {
        soundEngine.playReady();
        onToggleReady(!(me?.ready ?? false));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guest, me?.ready, onToggleReady]);

  const handleCopy = async () => {
    soundEngine.playClick();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(inviteUrl);
      } else {
        const el = document.createElement('textarea');
        el.value = inviteUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <main className="relative z-10 max-w-3xl mx-auto px-4 py-6 sm:py-10 space-y-6">
      <div className="text-center space-y-2">
        <div className="flex justify-center">
          <BalloonArchSprite size={88} />
        </div>
        <h1 className="font-pixel text-2xl sm:text-4xl text-white drop-shadow-[0_3px_0_#09091A]">
          PRECINCT 99 BRIEFING ROOM
        </h1>
        <p className="text-sm text-[#43D9C0] font-medium">
          &ldquo;There is no form of celebration more magnificent than a balloon arch.&rdquo;
        </p>
      </div>

      {/* Case Number Box */}
      <div className="arcade-panel p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <span className="text-[11px] uppercase tracking-widest text-slate-300 font-semibold">
            Confidential Case Number
          </span>
          <div
            data-testid="case-number-display"
            className="font-pixel text-3xl tracking-[0.18em] text-[#FFD166] mt-0.5 drop-shadow-[0_2px_0_#09091A]"
          >
            {publicState.caseNumber}
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`arcade-btn px-5 py-2.5 text-sm w-full sm:w-auto ${
            copied ? 'btn-energy' : 'btn-gold'
          }`}
        >
          {copied ? 'Invite Link Copied ✓' : 'Copy Invite Link'}
        </button>
      </div>

      {/* Two Player Slots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Host Slot */}
        <div className="arcade-panel p-5 flex flex-col items-center text-center gap-3 min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#A78BFA] font-bold">
            Detective 01 • Host
          </span>
          {host ? (
            <>
              <PixelAvatar
                avatarId={host.avatarId}
                mood={host.ready ? 'cheer' : 'idle'}
                size={84}
              />
              <div>
                <h2 className="font-pixel text-xl text-white">{host.displayName}</h2>
                <p className="text-xs text-slate-300">
                  {host.online ? 'Connected to Precinct' : 'Reconnecting...'}
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-md text-xs font-pixel tracking-wider border-2 border-[#09091A] ${
                  host.ready
                    ? 'bg-[#43D9C0] text-[#09091A] font-bold'
                    : 'bg-[#1B1A38] text-slate-200'
                }`}
              >
                {host.ready ? 'READY — NINE-NINE! ✓' : 'NOT READY'}
              </span>
            </>
          ) : null}
        </div>

        {/* Guest Slot */}
        <div className="arcade-panel p-5 flex flex-col items-center text-center gap-3 min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#F687B3] font-bold">
            Detective 02 • Birthday VIP
          </span>
          {guest ? (
            <>
              <PixelAvatar
                avatarId={guest.avatarId}
                mood={guest.ready ? 'cheer' : 'idle'}
                size={84}
              />
              <div>
                <h2 className="font-pixel text-xl text-white">{guest.displayName}</h2>
                <p className="text-xs text-slate-300">
                  {guest.online ? 'Reported for Duty' : 'Reconnecting...'}
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-md text-xs font-pixel tracking-wider border-2 border-[#09091A] ${
                  guest.ready
                    ? 'bg-[#43D9C0] text-[#09091A] font-bold'
                    : 'bg-[#1B1A38] text-slate-200'
                }`}
              >
                {guest.ready ? 'READY — NINE-NINE! ✓' : 'NOT READY'}
              </span>
            </>
          ) : (
            <div className="my-auto py-8 space-y-2">
              <div className="w-16 h-16 mx-auto rounded-lg border-2 border-dashed border-slate-500 bg-[#1B1A38] flex items-center justify-center text-[#FFD166] font-pixel text-2xl">
                ?
              </div>
              <p className="text-sm text-slate-300">Waiting for the other brain cell...</p>
            </div>
          )}
        </div>
      </div>

      {/* Ready CTA */}
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          disabled={!guest}
          onClick={() => {
            soundEngine.playReady();
            onToggleReady(!(me?.ready ?? false));
          }}
          className={`arcade-btn px-8 py-3 font-pixel text-xl tracking-wide w-full sm:w-auto inline-flex items-center justify-center gap-2 ${
            me?.ready ? 'btn-gold' : 'btn-energy'
          }`}
        >
          <span>
            {!guest
              ? 'Waiting for Partner to Join...'
              : me?.ready
                ? 'Ready! Waiting for Partner...'
                : 'Report for Duty (Ready Up)'}
          </span>
          {guest && <kbd className="kbd-hint hidden sm:inline-flex">Enter</kbd>}
        </button>
        <p className="text-xs text-slate-400">
          Once both players mark ready, the adventure begins automatically.
        </p>
      </div>
    </main>
  );
};
