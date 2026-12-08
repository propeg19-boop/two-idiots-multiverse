import {
  resolveTrackForScene,
  SOUNDTRACK_CONFIG,
  type MusicSceneId,
  type MusicTrackId,
  type SoundtrackEntry,
} from '@shared/soundtrack';

const PREFS_STORAGE_KEY = 'multiverse_bgm_prefs_v1';
const DEFAULT_BGM_VOLUME = 0.25; // 25% default per spec
const UNO_ESCALATION_COOLDOWN_MS = 12_000;

interface StoredMusicPrefs {
  volume: number;
  muted: boolean;
}

interface AudioChannel {
  id: 'A' | 'B';
  audio: HTMLAudioElement | null;
  track: SoundtrackEntry | null;
  scene: MusicSceneId | null;
  fadeFactor: number; // 0..1 crossfade envelope
}

type PrefsListener = (state: {
  volume: number;
  muted: boolean;
  unlocked: boolean;
  currentScene: MusicSceneId | null;
  currentTrackId: MusicTrackId | null;
}) => void;

function readStoredPrefs(): StoredMusicPrefs {
  if (typeof window === 'undefined') {
    return { volume: DEFAULT_BGM_VOLUME, muted: false };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { volume: DEFAULT_BGM_VOLUME, muted: false };
    const parsed = JSON.parse(raw) as Partial<StoredMusicPrefs>;
    const vol =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(1, parsed.volume))
        : DEFAULT_BGM_VOLUME;
    return {
      volume: vol,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { volume: DEFAULT_BGM_VOLUME, muted: false };
  }
}

function writeStoredPrefs(prefs: StoredMusicPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

class PersistentMusicManager {
  private volume: number;
  private muted: boolean;
  private unlocked = false;
  private unlockListenersInstalled = false;

  private activeChannelKey: 'A' | 'B' = 'A';
  private channels: Record<'A' | 'B', AudioChannel> = {
    A: { id: 'A', audio: null, track: null, scene: null, fadeFactor: 0 },
    B: { id: 'B', audio: null, track: null, scene: null, fadeFactor: 0 },
  };

  private currentScene: MusicSceneId | null = null;
  private currentTrackId: MusicTrackId | null = null;
  private lastTransitionAt = 0;
  private savedPositions = new Map<MusicSceneId, number>();
  private preloadCache = new Map<MusicTrackId, HTMLAudioElement>();

  private duckMultiplier = 1.0;
  private targetDuckMultiplier = 1.0;
  private duckRaf: number | null = null;

  private fadeRaf: number | null = null;
  private silenceTimer: number | null = null;
  private pendingPlayAfterUnlock: {
    scene: MusicSceneId;
    startOffsetSec?: number;
    fadeInMs?: number;
  } | null = null;

  private listeners = new Set<PrefsListener>();

  constructor() {
    const prefs = readStoredPrefs();
    this.volume = prefs.volume;
    this.muted = prefs.muted;
  }

  private emit(): void {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.musicScene = this.currentScene ?? 'none';
      document.documentElement.dataset.musicTrack = this.currentTrackId ?? 'none';
    }
    const state = this.getState();
    for (const cb of this.listeners) {
      cb(state);
    }
  }

  getState() {
    return {
      volume: this.volume,
      muted: this.muted,
      unlocked: this.unlocked,
      currentScene: this.currentScene,
      currentTrackId: this.currentTrackId,
    };
  }

  subscribe(listener: PrefsListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  installLifecycleHooks(): void {
    if (typeof window === 'undefined' || this.unlockListenersInstalled) return;
    this.unlockListenersInstalled = true;

    const handleGestureUnlock = () => {
      if (!this.unlocked) {
        this.unlocked = true;
        this.emit();
        if (this.pendingPlayAfterUnlock) {
          const pending = this.pendingPlayAfterUnlock;
          this.pendingPlayAfterUnlock = null;
          void this.transitionToScene(pending.scene, {
            fadeInMs: pending.fadeInMs,
            force: true,
            startOffsetSec: pending.startOffsetSec,
          });
        } else {
          // Resume active channel if browser paused it prior to gesture
          const active = this.channels[this.activeChannelKey];
          if (active.audio && active.audio.paused && !this.muted) {
            void active.audio.play().catch(() => undefined);
          }
        }
      }
    };

    window.addEventListener('pointerdown', handleGestureUnlock, { passive: true, capture: true });
    window.addEventListener('keydown', handleGestureUnlock, { passive: true, capture: true });
    window.addEventListener('touchstart', handleGestureUnlock, { passive: true, capture: true });

    const cleanup = () => this.stopAllImmediately();
    window.addEventListener('pagehide', cleanup);
    window.addEventListener('beforeunload', cleanup);
  }

  /**
   * Selectively preload at most the next 1-2 likely upcoming tracks without downloading all 12 songs at once.
   */
  preloadUpcoming(scenes: MusicSceneId[]): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const uniqueTracks = new Set<MusicTrackId>();
    for (const s of scenes.slice(0, 2)) {
      uniqueTracks.add(resolveTrackForScene(s).id);
    }

    // Keep preload cache tight (max 3 entries)
    if (this.preloadCache.size > 3) {
      for (const [k, el] of this.preloadCache.entries()) {
        if (!uniqueTracks.has(k) && k !== this.currentTrackId) {
          el.src = '';
          this.preloadCache.delete(k);
        }
      }
    }

    for (const id of uniqueTracks) {
      if (this.preloadCache.has(id) || id === this.currentTrackId) continue;
      const cfg = SOUNDTRACK_CONFIG[id];
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.src = cfg.filePath;
      this.preloadCache.set(id, audio);
    }
  }

  setVolume(nextVolume: number): void {
    this.volume = Math.max(0, Math.min(1, nextVolume));
    if (this.volume > 0 && this.muted) {
      this.muted = false;
    }
    writeStoredPrefs({ volume: this.volume, muted: this.muted });
    this.applyVolumes();
    this.emit();
  }

  setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    writeStoredPrefs({ volume: this.volume, muted: this.muted });
    this.applyVolumes();
    this.emit();
  }

  toggleMute(): void {
    this.setMuted(!this.muted);
  }

  /**
   * Smoothly duck music during dialogue, birthday surprises, or Finale personal song/video.
   */
  setDucking(targetFactor: number, durationMs = 550): void {
    const clamped = Math.max(0.05, Math.min(1, targetFactor));
    if (Math.abs(clamped - this.targetDuckMultiplier) < 0.01) return;
    this.targetDuckMultiplier = clamped;

    if (typeof window === 'undefined') {
      this.duckMultiplier = clamped;
      return;
    }
    if (this.duckRaf !== null) {
      cancelAnimationFrame(this.duckRaf);
      this.duckRaf = null;
    }

    const startVal = this.duckMultiplier;
    const startTime = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / Math.max(80, durationMs));
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * p);
      this.duckMultiplier = startVal + (clamped - startVal) * eased;
      this.applyVolumes();
      if (p < 1) {
        this.duckRaf = requestAnimationFrame(step);
      } else {
        this.duckRaf = null;
      }
    };
    this.duckRaf = requestAnimationFrame(step);
  }

  private applyVolumes(): void {
    for (const key of ['A', 'B'] as const) {
      const ch = this.channels[key];
      if (!ch.audio || !ch.track) continue;
      if (this.muted || this.volume <= 0) {
        ch.audio.muted = true;
        try {
          ch.audio.volume = 0;
        } catch {
          // iOS Safari volume can be read-only
        }
      } else {
        ch.audio.muted = false;
        const effective = Math.max(
          0,
          Math.min(1, this.volume * ch.track.recommendedGain * this.duckMultiplier * ch.fadeFactor)
        );
        try {
          ch.audio.volume = effective;
        } catch {
          // Ignore read-only volume browsers
        }
      }
    }
  }

  private createChannelAudio(track: SoundtrackEntry, scene: MusicSceneId, startAtSec: number): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;

    const audio = new Audio(track.filePath);
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audio.muted = this.muted;
    try {
      audio.volume = 0;
    } catch {
      // ignore
    }

    const seekSafely = () => {
      if (audio.readyState >= 1) {
        const target = Math.max(0, Math.min(Math.max(0, (audio.duration || track.durationSec) - 1), startAtSec));
        try {
          audio.currentTime = target;
        } catch {
          // Ignore seek errors while buffering
        }
      }
    };

    audio.addEventListener('loadedmetadata', seekSafely, { once: true });

    // Phrase-clean looping inside [loopStartSec, loopEndSec]
    audio.addEventListener('timeupdate', () => {
      if (audio.currentTime >= track.loopEndSec) {
        audio.currentTime = track.loopStartSec;
      }
    });

    audio.addEventListener('ended', () => {
      if (this.channels[this.activeChannelKey].audio === audio) {
        audio.currentTime = track.loopStartSec;
        void audio.play().catch(() => undefined);
      }
    });

    // Fail gracefully if file missing or unsupported without breaking gameplay
    audio.addEventListener('error', () => {
      if (this.channels.A.audio === audio) {
        this.channels.A.audio = null;
      }
      if (this.channels.B.audio === audio) {
        this.channels.B.audio = null;
      }
    });

    // Store scene reference cleanly
    void scene;
    return audio;
  }

  /**
   * Fade all active music cleanly to silence (used for the Coffee Mug whiteout pause).
   */
  fadeToSilence(durationMs = 1300): void {
    if (this.silenceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    this.currentScene = null;
    this.currentTrackId = null;
    this.emit();

    this.runCrossfadeTween(this.activeChannelKey, null, durationMs, () => {
      this.teardownChannel('A');
      this.teardownChannel('B');
    });
  }

  private teardownChannel(key: 'A' | 'B'): void {
    const ch = this.channels[key];
    if (ch.audio) {
      try {
        ch.audio.pause();
        ch.audio.removeAttribute('src');
        ch.audio.load();
      } catch {
        // Ignore teardown errors
      }
    }
    this.channels[key] = { id: key, audio: null, track: null, scene: null, fadeFactor: 0 };
  }

  private runCrossfadeTween(
    fromKey: 'A' | 'B' | null,
    toKey: 'A' | 'B' | null,
    durationMs: number,
    onDone?: () => void
  ): void {
    if (typeof window === 'undefined') return;
    if (this.fadeRaf !== null) {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }

    const fromStart = fromKey ? this.channels[fromKey].fadeFactor : 0;
    const startTime = performance.now();
    const totalMs = Math.max(120, durationMs);

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / totalMs);
      // Equal-power sinusoidal fade curve prevents dips or perceived loudness spikes during overlap
      const fadeInGain = Math.sin((t * Math.PI) / 2);
      const fadeOutGain = Math.cos((t * Math.PI) / 2);

      if (fromKey && this.channels[fromKey].audio) {
        this.channels[fromKey].fadeFactor = fromStart * fadeOutGain;
      }
      if (toKey && this.channels[toKey].audio) {
        this.channels[toKey].fadeFactor = fadeInGain;
      }
      this.applyVolumes();

      if (t < 1) {
        this.fadeRaf = requestAnimationFrame(tick);
      } else {
        this.fadeRaf = null;
        if (fromKey && fromKey !== toKey) {
          this.teardownChannel(fromKey);
        }
        onDone?.();
      }
    };

    this.fadeRaf = requestAnimationFrame(tick);
  }

  /**
   * Transition smoothly to a scene's assigned soundtrack.
   * No-ops if already playing that scene cleanly.
   */
  transitionToScene(
    scene: MusicSceneId,
    options?: {
      fadeInMs?: number;
      fadeOutMs?: number;
      delayMs?: number;
      force?: boolean;
      respectUnoCooldown?: boolean;
      startOffsetSec?: number;
    }
  ): void {
    this.installLifecycleHooks();

    if (this.silenceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (!options?.force && this.currentScene === scene) {
      return;
    }

    // Cooldown guard for escalating UNO stages
    const nowMs = Date.now();
    if (
      options?.respectUnoCooldown &&
      this.currentScene?.startsWith('uno_') &&
      nowMs - this.lastTransitionAt < UNO_ESCALATION_COOLDOWN_MS
    ) {
      return;
    }

    const track = resolveTrackForScene(scene);

    if (options?.delayMs && options.delayMs > 0 && typeof window !== 'undefined') {
      this.fadeToSilence(Math.min(1200, options.fadeOutMs ?? 1200));
      this.silenceTimer = window.setTimeout(() => {
        this.silenceTimer = null;
        this.transitionToScene(scene, { ...options, delayMs: 0, force: true });
      }, options.delayMs);
      return;
    }

    // Remember playback position of outgoing Hub track so returning feels continuous
    const prevKey = this.activeChannelKey;
    const prevCh = this.channels[prevKey];
    if (prevCh.audio && prevCh.track?.resumeOnReturn && prevCh.scene) {
      this.savedPositions.set(prevCh.scene, prevCh.audio.currentTime);
    }

    // Determine exact start timestamp (or saved Hub position, or synced offset)
    let startAt = track.entryTimestampSec;
    if (track.resumeOnReturn && this.savedPositions.has(scene)) {
      const saved = this.savedPositions.get(scene)!;
      if (saved >= track.loopStartSec && saved < track.loopEndSec - 4) {
        startAt = saved;
      }
    } else if (typeof options?.startOffsetSec === 'number' && options.startOffsetSec > 0) {
      startAt = Math.min(track.loopEndSec - 2, track.entryTimestampSec + options.startOffsetSec);
    }

    this.currentScene = scene;
    this.currentTrackId = track.id;
    this.lastTransitionAt = nowMs;
    this.emit();

    const nextKey: 'A' | 'B' = prevKey === 'A' ? 'B' : 'A';
    this.teardownChannel(nextKey);

    const nextAudio = this.createChannelAudio(track, scene, startAt);
    if (!nextAudio) return;

    this.channels[nextKey] = {
      id: nextKey,
      audio: nextAudio,
      track,
      scene,
      fadeFactor: 0,
    };
    this.activeChannelKey = nextKey;

    const fadeDuration = Math.max(
      options?.fadeInMs ?? track.fadeInMs,
      prevCh.audio ? (options?.fadeOutMs ?? prevCh.track?.fadeOutMs ?? 1600) : 0
    );

    const playPromise = nextAudio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.unlocked = true;
          this.pendingPlayAfterUnlock = null;
          this.runCrossfadeTween(prevCh.audio ? prevKey : null, nextKey, fadeDuration);
          this.emit();
        })
        .catch(() => {
          // Autoplay blocked before first gesture — queue smoothly cleanly until first interaction
          this.pendingPlayAfterUnlock = {
            scene,
            fadeInMs: options?.fadeInMs,
            startOffsetSec: options?.startOffsetSec,
          };
          this.teardownChannel(nextKey);
          this.activeChannelKey = prevKey;
        });
    } else {
      this.runCrossfadeTween(prevCh.audio ? prevKey : null, nextKey, fadeDuration);
    }
  }

  stopAllImmediately(): void {
    if (this.silenceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.fadeRaf !== null && typeof window !== 'undefined') {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }
    this.teardownChannel('A');
    this.teardownChannel('B');
    this.currentScene = null;
    this.currentTrackId = null;
  }
}

export const musicManager = new PersistentMusicManager();
