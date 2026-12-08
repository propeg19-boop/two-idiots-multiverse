import React, { useEffect, useState } from 'react';
import type { AvatarId } from '@shared/types';
import { PERSONALIZATION } from '@/config/personalization';
import { soundEngine } from '@/lib/audio/soundEngine';
import { AVATAR_OPTIONS, PixelAvatar } from '@/components/pixel/PixelAvatars';
import { PixelPortal } from '@/components/pixel/PixelPortal';
import { CheddarSprite } from '@/components/pixel/PixelProps';

interface OpeningScreenProps {
  loading: boolean;
  error: string | null;
  transportMode: 'supabase' | 'local-server';
  onCreateUniverse: (name: string, avatar: AvatarId) => Promise<void>;
  onJoinUniverse: (caseNumber: string, name: string, avatar: AvatarId) => Promise<void>;
  onStartTestMode: () => void;
  onClearError: () => void;
}

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  loading,
  error,
  transportMode,
  onCreateUniverse,
  onJoinUniverse,
  onStartTestMode,
  onClearError,
}) => {
  const [mode, setMode] = useState<'menu' | 'create' | 'join'>('menu');
  const [displayName, setDisplayName] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [avatarId, setAvatarId] = useState<AvatarId>('jake');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('case');
    if (code) {
      setCaseNumber(code.toUpperCase());
      setMode('join');
      setAvatarId('amy');
    }
  }, []);

  const handleSelectMode = (nextMode: 'create' | 'join') => {
    soundEngine.playClick();
    soundEngine.startAmbient('cosmic');
    onClearError();
    if (nextMode === 'create') {
      setDisplayName((prev) => prev || PERSONALIZATION.players.host.defaultName);
      setAvatarId(PERSONALIZATION.players.host.defaultAvatar);
    } else {
      setDisplayName((prev) => prev || PERSONALIZATION.players.birthday.defaultName);
      setAvatarId(PERSONALIZATION.players.birthday.defaultAvatar);
    }
    setMode(nextMode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playReady();
    if (mode === 'create') {
      await onCreateUniverse(
        displayName.trim() || PERSONALIZATION.players.host.defaultName,
        avatarId
      );
    } else if (mode === 'join') {
      await onJoinUniverse(
        caseNumber.trim().toUpperCase(),
        displayName.trim() || PERSONALIZATION.players.birthday.defaultName,
        avatarId
      );
    }
  };

  return (
    <main className="relative z-10 min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8">
      <div className="max-w-xl w-full space-y-6 text-center">
        {/* Top Portal + Cheddar */}
        <div className="flex flex-col items-center gap-3">
          <div className="relative inline-flex items-center justify-center">
            <PixelPortal color="#9067F5" status="available" size={120} />
            <div className="absolute -bottom-2 -right-4">
              <CheddarSprite size={46} />
            </div>
          </div>
          <span className="text-[11px] uppercase tracking-[0.2em] text-[#43D9C0] font-bold px-3 py-1 rounded-md bg-[#1B1A38] border-2 border-[#09091A] shadow-[0_3px_0_#09091A]">
            Precinct 99 • Multiverse Case Bureau
          </span>
        </div>

        {/* Title */}
        <div className="space-y-2">
          <h1 className="font-pixel text-3xl sm:text-5xl font-bold text-white leading-tight tracking-wide drop-shadow-[0_4px_0_#09091A]">
            {PERSONALIZATION.gameTitle}
          </h1>
          <p className="font-pixel text-lg sm:text-xl text-[#FFD166] drop-shadow-[0_2px_0_#09091A]">
            {PERSONALIZATION.subtitle}
          </p>
        </div>

        {/* Main Card */}
        <div className="arcade-panel p-5 sm:p-7 text-left space-y-5">
          {mode === 'menu' && (
            <div className="space-y-5 text-center">
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                Reality has been compromised by an illegal UNO card. Report for duty across three
                unstable dimensions to recover the missing fragments.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleSelectMode('create')}
                  className="arcade-btn btn-energy px-4 py-3 text-base font-pixel tracking-wide"
                >
                  Create Universe
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectMode('join')}
                  className="arcade-btn btn-portal px-4 py-3 text-base font-pixel tracking-wide"
                >
                  Join Universe
                </button>
              </div>

              <div className="pt-1 flex flex-col items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSelectMode('join')}
                  className="text-xs font-semibold text-[#FFD166] hover:text-white underline underline-offset-4"
                >
                  Enter Confidential Case Number
                </button>

                <button
                  type="button"
                  data-testid="test-mode-btn"
                  onClick={() => {
                    soundEngine.startAmbient('cosmic');
                    onStartTestMode();
                  }}
                  className="arcade-btn btn-gold px-4 py-2 min-h-[38px] text-xs font-pixel tracking-wide"
                >
                  Solo Test Mode (1 Device — Control Both Players)
                </button>
              </div>
            </div>
          )}

          {mode !== 'menu' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-pixel text-xl text-[#FFD166]">
                  {mode === 'create' ? 'CREATE PRECINCT' : 'REPORT FOR DUTY'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setMode('menu');
                    onClearError();
                  }}
                  className="arcade-btn btn-slate px-3 py-1 min-h-[34px] text-xs"
                >
                  ← Back
                </button>
              </div>

              {mode === 'join' && (
                <div>
                  <label
                    htmlFor="case-number-input"
                    className="block text-xs uppercase tracking-wider text-slate-300 font-semibold mb-1.5"
                  >
                    Confidential Case Number
                  </label>
                  <input
                    id="case-number-input"
                    type="text"
                    required
                    maxLength={12}
                    value={caseNumber}
                    onChange={(e) => setCaseNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. NINE9988"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#101022] border-2 border-[#09091A] shadow-[inset_0_0_0_1.5px_rgba(67,217,192,0.45)] font-pixel text-lg tracking-widest text-[#FFD166] uppercase"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="display-name-input"
                  className="block text-xs uppercase tracking-wider text-slate-300 font-semibold mb-1.5"
                >
                  Detective Callsign
                </label>
                <input
                  id="display-name-input"
                  type="text"
                  required
                  maxLength={24}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#101022] border-2 border-[#09091A] shadow-[inset_0_0_0_1.5px_rgba(144,103,245,0.45)] text-slate-100"
                />
              </div>

              <div>
                <span className="block text-xs uppercase tracking-wider text-slate-300 font-semibold mb-2">
                  Choose Your Nine-Nine Character
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {AVATAR_OPTIONS.map((opt) => {
                    const selected = avatarId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          soundEngine.playClick();
                          setAvatarId(opt.id);
                        }}
                        className={`p-2 rounded-lg border-2 border-[#09091A] flex flex-col items-center gap-1 transition-transform ${
                          selected
                            ? 'bg-[#9067F5] shadow-[0_2px_0_#7247DA] translate-y-[1px] ring-2 ring-[#FFD166]'
                            : 'bg-[#1B1A38] shadow-[0_3px_0_#09091A] hover:brightness-110'
                        }`}
                      >
                        <PixelAvatar
                          avatarId={opt.id}
                          mood={selected ? 'cheer' : 'idle'}
                          size={44}
                        />
                        <span className="text-[11px] font-semibold text-white leading-tight text-center">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#F47785] border-2 border-[#09091A] text-xs font-bold text-[#09091A]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`arcade-btn w-full font-pixel text-lg tracking-wide flex items-center justify-center gap-2 ${
                  mode === 'create' ? 'btn-energy' : 'btn-portal'
                }`}
              >
                <span>
                  {loading
                    ? 'Opening Portal...'
                    : mode === 'create'
                      ? 'Open Precinct & Get Case Number'
                      : 'Join Precinct'}
                </span>
                <kbd className="kbd-hint hidden sm:inline-flex">Enter</kbd>
              </button>
            </form>
          )}
        </div>

        <p className="text-[11px] text-slate-400">
          Cool. Cool cool cool. • Sync Mode:{' '}
          <span className="text-slate-200 font-medium">
            {transportMode === 'supabase' ? 'Supabase Realtime' : 'Local Authoritative Server'}
          </span>
        </p>
      </div>
    </main>
  );
};
