/**
 * Original Web Audio chiptune SFX synthesizer & ambient pad controller.
 * Starts strictly after user gesture and respects independent Music / SFX mute & volume.
 */
class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private sfxMuted = false;
  private musicMuted = false;
  private sfxVolume = 0.55;
  private musicVolume = 0.35;
  private ambientInterval: number | null = null;
  private ambientStep = 0;
  private activeResultClips: HTMLAudioElement[] = [];
  private clipCache = new Map<string, HTMLAudioElement>();
  private globalClickInstalled = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setSfxMuted(muted: boolean): void {
    this.sfxMuted = muted;
  }

  setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    if (muted) {
      this.stopAmbient();
    }
  }

  setSfxVolume(v: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, v));
  }

  setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
  }

  getSettings() {
    return {
      sfxMuted: this.sfxMuted,
      musicMuted: this.musicMuted,
      sfxVolume: this.sfxVolume,
      musicVolume: this.musicVolume,
    };
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'square', gainScale = 0.2, delay = 0): void {
    if (this.sfxMuted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const peak = Math.max(0.001, this.sfxVolume * gainScale);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick(): void {
    // Crisp tactile arcade blip
    this.tone(620, 0.032, 'square', 0.09, 0);
    this.tone(880, 0.025, 'triangle', 0.07, 0.014);
  }

  private playAudioClip(
    url: string,
    volumeScale: number,
    trackAsResult: boolean,
    fallback?: () => void
  ): void {
    if (this.sfxMuted || this.sfxVolume <= 0 || typeof window === 'undefined' || typeof Audio === 'undefined') {
      return;
    }
    try {
      if (trackAsResult) {
        this.stopResultClips();
      }
      const base = this.clipCache.get(url) ?? new Audio(url);
      if (!this.clipCache.has(url)) {
        base.preload = 'auto';
        this.clipCache.set(url, base);
      }
      const audio = trackAsResult ? base : (base.cloneNode(true) as HTMLAudioElement);
      audio.currentTime = 0;
      audio.volume = Math.max(0, Math.min(1, this.sfxVolume * volumeScale));
      if (trackAsResult) {
        this.activeResultClips.push(audio);
      }
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          fallback?.();
        });
      }
    } catch {
      fallback?.();
    }
  }

  preload(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const urls = [
      '/audio/victory.mp3',
      '/audio/lose.wav',
      '/audio/sfx/card-throw.ogg',
      '/audio/sfx/card-pick.ogg',
      '/audio/sfx/card-land.ogg',
      '/audio/sfx/card-shuffle.ogg',
      '/audio/sfx/special-card.ogg',
    ];
    for (const url of urls) {
      if (!this.clipCache.has(url)) {
        const audio = new Audio(url);
        audio.preload = 'auto';
        this.clipCache.set(url, audio);
      }
    }
  }

  stopResultClips(): void {
    for (const clip of this.activeResultClips) {
      try {
        clip.pause();
        clip.currentTime = 0;
      } catch {
        // Ignore audio element teardown errors
      }
    }
    this.activeResultClips = [];
  }

  installGlobalClickSounds(): void {
    if (typeof document === 'undefined' || this.globalClickInstalled) return;
    this.globalClickInstalled = true;
    document.addEventListener(
      'pointerdown',
      (ev) => {
        const target = ev.target as HTMLElement | null;
        if (!target) return;
        const btn = target.closest('button, [role="button"], a[href], input[type="submit"]');
        if (!btn) return;
        if ((btn as HTMLButtonElement).disabled || btn.getAttribute('aria-disabled') === 'true') return;
        if (btn.getAttribute('data-silent-click') === 'true') return;
        this.playClick();
      },
      { passive: true, capture: true }
    );
  }

  playVictory(): void {
    this.playAudioClip('/audio/victory.mp3', 0.95, true, () => {
      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((f, idx) => this.tone(f, 0.2, 'triangle', 0.18, idx * 0.09));
    });
  }

  playLose(): void {
    this.playAudioClip('/audio/lose.wav', 0.95, true, () => {
      const wah = [311.13, 293.66, 277.18, 220];
      wah.forEach((f, idx) => this.tone(f, 0.28, 'sawtooth', 0.14, idx * 0.18));
    });
  }

  playCardThrow(): void {
    this.playAudioClip('/audio/sfx/card-throw.ogg', 0.75, false, () => this.playCard());
  }

  playCardPick(): void {
    this.playAudioClip('/audio/sfx/card-pick.ogg', 0.72, false, () => {
      this.tone(480, 0.06, 'triangle', 0.12);
    });
  }

  playCardLand(): void {
    this.playAudioClip('/audio/sfx/card-land.ogg', 0.72, false, () => this.playCard());
  }

  playCardShuffle(): void {
    this.playAudioClip('/audio/sfx/card-shuffle.ogg', 0.65, false, () => {
      [340, 410, 480].forEach((f, i) => this.tone(f, 0.05, 'triangle', 0.09, i * 0.04));
    });
  }

  playSpecialCard(): void {
    this.playAudioClip('/audio/sfx/special-card.ogg', 0.8, false, () => this.playSurprise());
  }

  playReady(): void {
    this.tone(523.25, 0.08, 'square', 0.14, 0);
    this.tone(659.25, 0.1, 'square', 0.14, 0.07);
    this.tone(783.99, 0.14, 'square', 0.14, 0.14);
  }

  playSwish(): void {
    this.tone(587.33, 0.09, 'triangle', 0.18, 0);
    this.tone(880, 0.16, 'triangle', 0.2, 0.08);
    this.tone(1174.66, 0.2, 'sine', 0.18, 0.16);
  }

  playMiss(): void {
    this.tone(240, 0.12, 'sawtooth', 0.12, 0);
    this.tone(175, 0.18, 'sawtooth', 0.12, 0.1);
  }

  playCard(): void {
    this.tone(420, 0.05, 'triangle', 0.14, 0);
    this.tone(620, 0.07, 'triangle', 0.12, 0.04);
  }

  playPenalty(): void {
    this.tone(311, 0.1, 'sawtooth', 0.14, 0);
    this.tone(261, 0.12, 'sawtooth', 0.14, 0.09);
    this.tone(196, 0.18, 'sawtooth', 0.14, 0.18);
  }

  playSurprise(): void {
    // Dramatic Nine-Nine brass-like chiptune fanfare
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.tone(n, 0.14, 'square', 0.16, idx * 0.07));
  }

  playPortalUnlock(): void {
    const arp = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    arp.forEach((n, idx) => this.tone(n, 0.2, 'triangle', 0.16, idx * 0.08));
  }

  startAmbient(mode: 'cosmic' | 'quiet' = 'cosmic'): void {
    this.stopAmbient();
    if (this.musicMuted || typeof window === 'undefined') return;
    const scale =
      mode === 'cosmic'
        ? [261.63, 329.63, 392.0, 493.88, 392.0, 329.63]
        : [220.0, 261.63, 329.63, 392.0, 329.63, 261.63];

    this.ambientInterval = window.setInterval(() => {
      if (this.musicMuted || this.musicVolume <= 0) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const freq = scale[this.ambientStep % scale.length];
      this.ambientStep += 1;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const peak = Math.max(0.001, this.musicVolume * 0.045);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.15);
    }, 1200);
  }

  stopAmbient(): void {
    if (this.ambientInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambientInterval);
      this.ambientInterval = null;
    }
  }
}

export const soundEngine = new ArcadeSoundEngine();
