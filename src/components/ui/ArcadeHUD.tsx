import React, { useEffect, useState } from 'react';
import type { PublicRoomState, Seat } from '@shared/types';
import { soundEngine } from '@/lib/audio/soundEngine';
import { PixelAvatar, type AvatarMood } from '@/components/pixel/PixelAvatars';
import { GearPixelIcon, SoundPixelIcon } from '@/components/pixel/PixelIcons';
import { CoffeeMugFragmentSprite } from '@/components/pixel/PixelProps';

interface ArcadeHUDProps {
  publicState: PublicRoomState;
  mySeat: Seat;
  connectionStatus: 'connected' | 'reconnecting' | 'disconnected';
  testMode?: boolean;
  onSwitchTestSeat?: (seat: Seat) => void;
  onTestJump?: (
    target: 'lobby' | 'hub' | 'basketball' | 'doodle' | 'doodle_bonus' | 'uno' | 'finale'
  ) => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  onPauseToggle: () => void;
  onRequestSkip: () => void;
  onAckSkip: (approve: boolean) => void;
  onLeaveRoom: () => void;
}

function derivePlayerMood(publicState: PublicRoomState, seat: Seat): AvatarMood {
  const player = publicState.players[seat];
  if (!player || !player.online) return 'sleep';
  if (publicState.phase === 'lobby') return player.ready ? 'cheer' : 'idle';
  if (publicState.phase === 'finale') return 'happy';
  if (publicState.phase === 'uno' && publicState.uno) {
    if (publicState.uno.winner === seat) return 'cheer';
    if (publicState.uno.handCounts[seat] >= 20) return 'shock';
    if (publicState.uno.currentTurn === seat) return 'think';
  }
  if (publicState.phase === 'basketball' && publicState.basketball) {
    if (publicState.basketball.winner === seat) return 'cheer';
    if (publicState.basketball.currentTurn === seat) return 'happy';
  }
  return 'idle';
}

export const ArcadeHUD: React.FC<ArcadeHUDProps> = ({
  publicState,
  mySeat,
  connectionStatus,
  testMode = false,
  onSwitchTestSeat,
  onTestJump,
  reducedMotion,
  onToggleReducedMotion,
  onPauseToggle,
  onRequestSkip,
  onAckSkip,
  onLeaveRoom,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(() => soundEngine.getSettings().sfxMuted);
  const [musicMuted, setMusicMuted] = useState(() => soundEngine.getSettings().musicMuted);

  const host = publicState.players.host;
  const guest = publicState.players.guest;
  const isFinale = publicState.phase === 'finale';
  const partnerSeat: Seat = mySeat === 'host' ? 'guest' : 'host';
  const partner = publicState.players[partnerSeat];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && settingsOpen) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  const toggleSfx = () => {
    const next = !sfxMuted;
    soundEngine.setSfxMuted(next);
    setSfxMuted(next);
  };

  const toggleMusic = () => {
    const next = !musicMuted;
    soundEngine.setMusicMuted(next);
    setMusicMuted(next);
    if (!next) {
      soundEngine.startAmbient(isFinale ? 'quiet' : 'cosmic');
    }
  };

  const canSkipCurrent =
    mySeat === 'host' &&
    (publicState.phase === 'basketball' ||
      publicState.phase === 'doodle' ||
      publicState.phase === 'uno');

  return (
    <>
      <header className="relative z-20 w-full max-w-[1120px] mx-auto px-3 sm:px-4 pt-3 pb-2">
        {/* Three-position topbar */}
        <div className="arcade-panel px-3 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0">
          {/* Position 1 (Left): Player Pills */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
            {host && (
              <div className="flex items-center gap-2 min-w-0">
                <PixelAvatar
                  avatarId={host.avatarId}
                  mood={derivePlayerMood(publicState, 'host')}
                  size={34}
                />
                <div className="leading-tight min-w-0">
                  <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                    <span className="truncate max-w-[90px] sm:max-w-[130px]">{host.displayName}</span>
                    {mySeat === 'host' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#9067F5] text-white border border-[#09091A] font-pixel">
                        YOU
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-semibold flex items-center gap-1 text-slate-300">
                    <span
                      className={`inline-block w-2 h-2 rounded-full border border-[#09091A] ${
                        host.online ? 'bg-[#43D9C0]' : 'bg-[#F47785]'
                      }`}
                    />
                    <span>{host.online ? 'ONLINE' : 'OFFLINE'}</span>
                  </div>
                </div>
              </div>
            )}

            <span className="text-xs text-[#FFD166] font-pixel font-bold">VS</span>

            {guest ? (
              <div className="flex items-center gap-2 min-w-0">
                <PixelAvatar
                  avatarId={guest.avatarId}
                  mood={derivePlayerMood(publicState, 'guest')}
                  size={34}
                />
                <div className="leading-tight min-w-0">
                  <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                    <span className="truncate max-w-[90px] sm:max-w-[130px]">{guest.displayName}</span>
                    {mySeat === 'guest' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F687B3] text-[#09091A] border border-[#09091A] font-pixel font-bold">
                        YOU
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-semibold flex items-center gap-1 text-slate-300">
                    <span
                      className={`inline-block w-2 h-2 rounded-full border border-[#09091A] ${
                        guest.online ? 'bg-[#43D9C0]' : 'bg-[#F47785]'
                      }`}
                    />
                    <span>{guest.online ? 'ONLINE' : 'OFFLINE'}</span>
                  </div>
                </div>
              </div>
            ) : (
              <span className="text-xs text-slate-400 italic">Waiting for Partner...</span>
            )}
          </div>

          {/* Position 2 (Center): Reality Fragment Coffee Mug Chip */}
          {!isFinale && (
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#101022] border-2 border-[#09091A] shadow-[inset_0_0_0_1px_rgba(255,209,102,0.3)]"
              title="Reality Fragment Coffee Mug Shards"
            >
              {[0, 1, 2].map((i) => (
                <CoffeeMugFragmentSprite
                  key={i}
                  collected={i < publicState.fragments}
                  color={i === 0 ? '#FFD166' : i === 1 ? '#43D9C0' : '#F687B3'}
                  size={20}
                />
              ))}
              <span className="text-xs font-pixel font-bold text-[#FFD166] ml-1">
                {publicState.fragments}/3
              </span>
            </div>
          )}

          {/* Position 3 (Right): System Controls */}
          <div className="flex items-center gap-2 ml-auto sm:ml-0">
            <button
              type="button"
              onClick={toggleSfx}
              aria-pressed={!sfxMuted}
              aria-label={sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
              className="arcade-btn btn-slate px-2.5 py-1.5 min-h-[38px] text-xs inline-flex items-center gap-1.5"
            >
              <SoundPixelIcon muted={sfxMuted} size={14} />
              <span>{sfxMuted ? 'SFX: OFF' : 'SFX: ON'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings and pause menu"
              className="arcade-btn btn-slate px-2.5 py-1.5 min-h-[38px] text-xs inline-flex items-center gap-1.5"
            >
              <GearPixelIcon size={14} />
              <span>MENU</span>
            </button>
          </div>
        </div>

        {/* Connection warning banner */}
        {(connectionStatus !== 'connected' || (partner && !partner.online)) && (
          <div className="mt-2 px-3 py-1.5 rounded-lg bg-[#F47785] border-2 border-[#09091A] text-xs font-bold text-[#09091A] flex items-center justify-between shadow-[0_3px_0_#DC5564]">
            <span>
              {connectionStatus !== 'connected'
                ? 'The Pontiac Bandit escaped again. Reconnecting to Precinct...'
                : `${partner?.displayName ?? 'Partner'} temporarily disconnected — waiting for reconnect.`}
            </span>
          </div>
        )}
        {/* Solo Test Mode Bar (Single-device dual-seat simulator + universe quick-jump) */}
        {testMode && (
          <div
            data-testid="test-mode-bar"
            className="mt-2 arcade-panel-dark px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-2 border-[#FFD166]/65"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#FFD166] text-[#09091A] text-[10px] font-pixel font-bold">
                SOLO TEST MODE
              </span>
              <span className="text-[11px] text-slate-300">Control Seat:</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="test-seat-host"
                  onClick={() => onSwitchTestSeat?.('host')}
                  className={`arcade-btn px-2.5 py-1 min-h-[28px] text-[11px] font-pixel ${
                    mySeat === 'host' ? 'btn-energy' : 'btn-slate'
                  }`}
                >
                  {host?.displayName ?? 'Leo'} (Host)
                </button>
                <button
                  type="button"
                  data-testid="test-seat-guest"
                  onClick={() => onSwitchTestSeat?.('guest')}
                  className={`arcade-btn px-2.5 py-1 min-h-[28px] text-[11px] font-pixel ${
                    mySeat === 'guest' ? 'btn-love' : 'btn-slate'
                  }`}
                >
                  {guest?.displayName ?? 'Birthday VIP'} (VIP)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] text-slate-300 mr-1">Jump:</span>
              {(
                [
                  ['hub', 'Hub'],
                  ['basketball', 'Hoops'],
                  ['doodle', 'Doodle'],
                  ['doodle_bonus', 'Draw&Guess'],
                  ['uno', 'UNO'],
                  ['finale', 'Finale'],
                ] as const
              ).map(([target, label]) => (
                <button
                  key={target}
                  type="button"
                  data-testid={`test-jump-${target}`}
                  onClick={() => onTestJump?.(target)}
                  className={`arcade-btn px-2 py-1 min-h-[28px] text-[10px] font-pixel ${
                    publicState.phase === target ? 'btn-portal' : 'btn-slate'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Pause Overlay */}
      {publicState.pauseRequest.requestedBy && (
        <div className="fixed inset-0 z-40 bg-[#101022]/85 flex items-center justify-center p-4">
          <div className="arcade-panel max-w-md w-full p-6 text-center space-y-4">
            <h2 className="font-pixel text-2xl text-[#FFD166]">PRECINCT PAUSED</h2>
            <p className="text-sm text-slate-200">
              {publicState.players[publicState.pauseRequest.requestedBy]?.displayName} hit pause.
              Grab water, yell &ldquo;Nine-Nine!&rdquo;, and resume whenever ready.
            </p>
            <button
              type="button"
              onClick={onPauseToggle}
              className="arcade-btn btn-energy w-full font-pixel text-lg"
            >
              Resume Adventure
            </button>
          </div>
        </div>
      )}

      {/* Mutual Recovery Skip Modal */}
      {publicState.skipRequest.targetGame && (
        <div className="fixed inset-0 z-40 bg-[#101022]/85 flex items-center justify-center p-4">
          <div className="arcade-panel max-w-md w-full p-6 text-center space-y-4">
            <h2 className="font-pixel text-xl text-[#FFD166]">EMERGENCY RECOVERY SKIP</h2>
            <p className="text-sm text-slate-200">
              Host requested skipping <span className="font-bold">{publicState.skipRequest.targetGame}</span>. Both players must confirm to award the fragment and return to the Hub.
            </p>
            <div className="flex gap-3 justify-center text-xs text-slate-300">
              <span>Host: {publicState.skipRequest.ackedByHost ? 'Confirmed' : 'Pending'}</span>
              <span>•</span>
              <span>Partner: {publicState.skipRequest.ackedByGuest ? 'Confirmed' : 'Pending'}</span>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => onAckSkip(false)}
                className="arcade-btn btn-slate flex-1"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onAckSkip(true)}
                className="arcade-btn btn-portal flex-1"
              >
                Confirm Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Case Settings"
          className="fixed inset-0 z-50 bg-[#101022]/85 flex items-center justify-center p-4"
        >
          <div className="arcade-panel max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-pixel text-xl text-[#FFD166]">CASE SETTINGS</h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="arcade-btn btn-slate px-3 py-1 min-h-[34px] text-xs inline-flex items-center gap-1"
              >
                <span>CLOSE</span>
                <kbd className="kbd-hint hidden sm:inline-flex">Esc</kbd>
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between arcade-panel-dark p-2.5">
                <span className="font-medium">Sound Effects</span>
                <button
                  type="button"
                  aria-pressed={!sfxMuted}
                  onClick={toggleSfx}
                  className={`arcade-btn px-3 py-1 min-h-[34px] text-xs ${
                    sfxMuted ? 'btn-slate' : 'btn-energy'
                  }`}
                >
                  {sfxMuted ? 'Muted' : 'Enabled'}
                </button>
              </div>
              <div className="flex items-center justify-between arcade-panel-dark p-2.5">
                <span className="font-medium">Ambient Music</span>
                <button
                  type="button"
                  aria-pressed={!musicMuted}
                  onClick={toggleMusic}
                  className={`arcade-btn px-3 py-1 min-h-[34px] text-xs ${
                    musicMuted ? 'btn-slate' : 'btn-energy'
                  }`}
                >
                  {musicMuted ? 'Muted' : 'Enabled'}
                </button>
              </div>
              <div className="flex items-center justify-between arcade-panel-dark p-2.5">
                <span className="font-medium">Reduced Motion</span>
                <button
                  type="button"
                  aria-pressed={reducedMotion}
                  onClick={onToggleReducedMotion}
                  className={`arcade-btn px-3 py-1 min-h-[34px] text-xs ${
                    reducedMotion ? 'btn-gold' : 'btn-slate'
                  }`}
                >
                  {reducedMotion ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <div className="pt-3 space-y-2.5 border-t border-slate-700/60">
              <button
                type="button"
                onClick={() => {
                  onPauseToggle();
                  setSettingsOpen(false);
                }}
                className="arcade-btn btn-slate w-full text-sm"
              >
                {publicState.pauseRequest.requestedBy ? 'Resume Game' : 'Pause Game'}
              </button>
              {canSkipCurrent && (
                <button
                  type="button"
                  onClick={() => {
                    onRequestSkip();
                    setSettingsOpen(false);
                  }}
                  className="arcade-btn btn-gold w-full text-sm"
                >
                  Recovery: Skip Stuck Stage
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onLeaveRoom();
                }}
                className="arcade-btn btn-danger w-full text-sm"
              >
                Exit Precinct (Disconnect)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
