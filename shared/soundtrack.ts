export type MusicTrackId =
  | 'blue_hour'
  | 'blue_orangeade'
  | 'run_away'
  | 'no_rules'
  | 'poppin_star'
  | 'cat_and_dog'
  | 'ggum'
  | 'talk_to_you'
  | 'nothin_bout_me'
  | 'good_boy_gone_bad'
  | 'sugar_rush_ride'
  | 'nap_of_a_star';

export type MusicSceneId =
  | 'opening'
  | 'lobby'
  | 'hub'
  | 'basketball'
  | 'doodle_play'
  | 'doodle_reveal'
  | 'uno_open'
  | 'uno_mid'
  | 'uno_chaos'
  | 'uno_final'
  | 'mug_awakening'
  | 'universe_99';

export type MusicEnergyClass =
  | 'dreamy'
  | 'playful'
  | 'adventurous'
  | 'upbeat'
  | 'lighthearted'
  | 'chaotic_cute'
  | 'confident'
  | 'competitive'
  | 'intense'
  | 'showdown'
  | 'climax'
  | 'intimate';

export interface SoundtrackEntry {
  id: MusicTrackId;
  title: string;
  artist: string;
  filePath: string;
  scene: MusicSceneId;
  durationSec: number;
  entryTimestampSec: number;
  loopStartSec: number;
  loopEndSec: number;
  recommendedGain: number;
  energyClass: MusicEnergyClass;
  estimatedBpm: number;
  measuredRmsDb: number;
  measuredPeakDb: number;
  fadeInMs: number;
  fadeOutMs: number;
  transitionPriority: number;
  resumeOnReturn?: boolean;
  exclusiveToScene?: 'universe_99';
  analysisNotes: string;
}

/**
 * Centralized soundtrack metadata generated from offline Chromium Web Audio + Python/SciPy analysis.
 * All timestamps, loop bounds, normalized gains (targeting ~-16.5 dBFS perceived RMS), and fade
 * durations can be edited directly here without touching the audio engine.
 */
export const SOUNDTRACK_CONFIG: Record<MusicTrackId, SoundtrackEntry> = {
  blue_hour: {
    id: 'blue_hour',
    title: 'Blue Hour',
    artist: 'TXT',
    filePath: '/audio/music/blue-hour.mp3',
    scene: 'opening',
    durationSec: 245.957,
    entryTimestampSec: 11.5,
    loopStartSec: 12.0,
    loopEndSec: 234.0,
    recommendedGain: 0.672,
    energyClass: 'dreamy',
    estimatedBpm: 112,
    measuredRmsDb: -13.05,
    measuredPeakDb: -1.39,
    fadeInMs: 1800,
    fadeOutMs: 1600,
    transitionPriority: 10,
    analysisNotes:
      '0-8s is a quiet ambient swell (-23.5 dB). Warm disco groove enters cleanly at 11.5-12s (-13.0 dB), welcoming players immediately.',
  },
  blue_orangeade: {
    id: 'blue_orangeade',
    title: 'Blue Orangeade',
    artist: 'TXT',
    filePath: '/audio/music/blue-orangeade.mp3',
    scene: 'lobby',
    durationSec: 187.234,
    entryTimestampSec: 0.6,
    loopStartSec: 1.5,
    loopEndSec: 178.0,
    recommendedGain: 0.93,
    energyClass: 'playful',
    estimatedBpm: 111,
    measuredRmsDb: -15.87,
    measuredPeakDb: -3.23,
    fadeInMs: 1500,
    fadeOutMs: 1600,
    transitionPriority: 15,
    analysisNotes:
      'Playful bouncy groove starts immediately at -17.1 dB before blooming into the -15.3 dB chorus at 39s while players ready up.',
  },
  run_away: {
    id: 'run_away',
    title: 'Run Away',
    artist: 'TXT',
    filePath: '/audio/music/run-away.mp3',
    scene: 'hub',
    durationSec: 219.73,
    entryTimestampSec: 7.8,
    loopStartSec: 8.2,
    loopEndSec: 204.0,
    recommendedGain: 1.075,
    energyClass: 'adventurous',
    estimatedBpm: 129,
    measuredRmsDb: -17.13,
    measuredPeakDb: -4.37,
    fadeInMs: 2000,
    fadeOutMs: 1600,
    transitionPriority: 20,
    resumeOnReturn: true,
    analysisNotes:
      '0-7.5s intro sits near -30 dB; driving guitar/magical adventure rhythm arrives at 7.8-8.0s (-17.7 dB). Resumes playback position on Hub return.',
  },
  no_rules: {
    id: 'no_rules',
    title: 'No Rules',
    artist: 'TXT',
    filePath: '/audio/music/no-rules.mp3',
    scene: 'basketball',
    durationSec: 188.523,
    entryTimestampSec: 7.8,
    loopStartSec: 8.2,
    loopEndSec: 182.0,
    recommendedGain: 1.163,
    energyClass: 'upbeat',
    estimatedBpm: 119,
    measuredRmsDb: -17.81,
    measuredPeakDb: -3.74,
    fadeInMs: 1500,
    fadeOutMs: 1600,
    transitionPriority: 30,
    analysisNotes:
      'Intro before 7.5s is -31.5 dB. Upbeat rhythmic funky groove kicks in cleanly at 7.8s (-19.7 -> -17.1 dB chorus); +1.163 gain balances softer mastering.',
  },
  poppin_star: {
    id: 'poppin_star',
    title: "Poppin' Star",
    artist: 'TXT',
    filePath: '/audio/music/poppin-star.mp3',
    scene: 'doodle_play',
    durationSec: 191.797,
    entryTimestampSec: 8.0,
    loopStartSec: 8.2,
    loopEndSec: 186.0,
    recommendedGain: 0.644,
    energyClass: 'lighthearted',
    estimatedBpm: 136,
    measuredRmsDb: -12.68,
    measuredPeakDb: 0,
    fadeInMs: 1500,
    fadeOutMs: 1500,
    transitionPriority: 30,
    analysisNotes:
      'Skips quiet -30 dB intro and enters bubbly lighthearted verse at 8.0s (-16.4 dB) so drawing feels playful without distracting focus.',
  },
  cat_and_dog: {
    id: 'cat_and_dog',
    title: 'Cat & Dog',
    artist: 'TXT',
    filePath: '/audio/music/cat-and-dog.mp3',
    scene: 'doodle_reveal',
    durationSec: 188.291,
    entryTimestampSec: 16.2,
    loopStartSec: 16.5,
    loopEndSec: 184.0,
    recommendedGain: 0.55,
    energyClass: 'chaotic_cute',
    estimatedBpm: 80,
    measuredRmsDb: -10.3,
    measuredPeakDb: 0,
    fadeInMs: 1400,
    fadeOutMs: 1800,
    transitionPriority: 35,
    analysisNotes:
      'First 3.5s are silent (-60 dB); iconic bouncy beat drop hits at 16.2-17s (+0.1686 jump / -9.3 dB) right as sketches unseal.',
  },
  ggum: {
    id: 'ggum',
    title: 'GGUM',
    artist: 'YEONJUN',
    filePath: '/audio/music/ggum.mp3',
    scene: 'uno_open',
    durationSec: 150.163,
    entryTimestampSec: 15.5,
    loopStartSec: 16.0,
    loopEndSec: 146.0,
    recommendedGain: 0.55,
    energyClass: 'confident',
    estimatedBpm: 129,
    measuredRmsDb: -9.74,
    measuredPeakDb: 0,
    fadeInMs: 1500,
    fadeOutMs: 1800,
    transitionPriority: 40,
    analysisNotes:
      'Swaggering synth/808 drop locks in at 15.5s (-10.9 -> -8.7 dB at 28s) for confident UNO opening energy.',
  },
  talk_to_you: {
    id: 'talk_to_you',
    title: 'Talk to You',
    artist: 'YEONJUN',
    filePath: '/audio/music/talk-to-you.mp3',
    scene: 'uno_mid',
    durationSec: 152.213,
    entryTimestampSec: 30.8,
    loopStartSec: 31.0,
    loopEndSec: 143.0,
    recommendedGain: 0.55,
    energyClass: 'competitive',
    estimatedBpm: 103,
    measuredRmsDb: -9.41,
    measuredPeakDb: 0,
    fadeInMs: 1800,
    fadeOutMs: 1800,
    transitionPriority: 45,
    analysisNotes:
      'Brief 28s dip (-11.4 dB) launches into punchy competitive chorus at 30.8-31.0s (-8.7 dB, high percussive flux).',
  },
  nothin_bout_me: {
    id: 'nothin_bout_me',
    title: "Nothin' 'Bout Me",
    artist: 'YEONJUN',
    filePath: '/audio/music/nothin-bout-me.mp3',
    scene: 'uno_chaos',
    durationSec: 134.315,
    entryTimestampSec: 65.5,
    loopStartSec: 8.0,
    loopEndSec: 125.0,
    recommendedGain: 0.55,
    energyClass: 'intense',
    estimatedBpm: 83,
    measuredRmsDb: -9.58,
    measuredPeakDb: 0,
    fadeInMs: 1600,
    fadeOutMs: 1800,
    transitionPriority: 50,
    analysisNotes:
      '64s tension dip (-16.2 dB) explodes into maximum guitar/bass intensity at 66-68s (+0.22 jump / -8.2 dB) matching UNO stack chaos.',
  },
  good_boy_gone_bad: {
    id: 'good_boy_gone_bad',
    title: 'Good Boy Gone Bad',
    artist: 'TXT',
    filePath: '/audio/music/good-boy-gone-bad.mp3',
    scene: 'uno_final',
    durationSec: 190.113,
    entryTimestampSec: 47.5,
    loopStartSec: 48.0,
    loopEndSec: 184.0,
    recommendedGain: 0.596,
    energyClass: 'showdown',
    estimatedBpm: 132,
    measuredRmsDb: -12.0,
    measuredPeakDb: 0,
    fadeInMs: 1800,
    fadeOutMs: 2000,
    transitionPriority: 55,
    analysisNotes:
      'Pre-chorus tension locks into heavy anthemic rock chorus drop at 47.5-48.0s (-11.5 -> -10.0 dB) for Mercy-risk & final-card showdowns.',
  },
  sugar_rush_ride: {
    id: 'sugar_rush_ride',
    title: 'Sugar Rush Ride',
    artist: 'TXT',
    filePath: '/audio/music/sugar-rush-ride.mp3',
    scene: 'mug_awakening',
    durationSec: 186.688,
    entryTimestampSec: 63.2,
    loopStartSec: 68.0,
    loopEndSec: 180.0,
    recommendedGain: 0.55,
    energyClass: 'climax',
    estimatedBpm: 125,
    measuredRmsDb: -9.23,
    measuredPeakDb: 0,
    fadeInMs: 1200,
    fadeOutMs: 1500,
    transitionPriority: 90,
    analysisNotes:
      'Video is 7.93s: mug auric surge builds 0-4.5s, coffee pillar erupts ~4.8s, whiteout at ~6.8s. Starting at 63.2s hits the whispered tension build (64-67.5s) and fires the -5.5 dB / 123-flux whistle drop at 68.0s (~4.8s in video) before fading to silence into whiteout.',
  },
  nap_of_a_star: {
    id: 'nap_of_a_star',
    title: 'Nap of a Star',
    artist: 'TXT',
    filePath: '/audio/music/nap-of-a-star.mp3',
    scene: 'universe_99',
    durationSec: 242.974,
    entryTimestampSec: 1.5,
    loopStartSec: 4.0,
    loopEndSec: 236.0,
    recommendedGain: 0.676,
    energyClass: 'intimate',
    estimatedBpm: 140,
    measuredRmsDb: -13.1,
    measuredPeakDb: 0.25,
    fadeInMs: 4200,
    fadeOutMs: 2500,
    transitionPriority: 100,
    exclusiveToScene: 'universe_99',
    analysisNotes:
      'Reserved exclusively for Universe 99. Skips 1.5s initial air and fades in slowly over 4.2s on gentle acoustic ballad guitar (-20 dB intro opening cleanly into emotional swells).',
  },
};

export const SCENE_TO_TRACK_ID: Record<MusicSceneId, MusicTrackId> = {
  opening: 'blue_hour',
  lobby: 'blue_orangeade',
  hub: 'run_away',
  basketball: 'no_rules',
  doodle_play: 'poppin_star',
  doodle_reveal: 'cat_and_dog',
  uno_open: 'ggum',
  uno_mid: 'talk_to_you',
  uno_chaos: 'nothin_bout_me',
  uno_final: 'good_boy_gone_bad',
  mug_awakening: 'sugar_rush_ride',
  universe_99: 'nap_of_a_star',
};

export const UNO_PROGRESSION_TRACKS: readonly MusicSceneId[] = [
  'uno_open',
  'uno_mid',
  'uno_chaos',
  'uno_final',
] as const;

/**
 * Pure selector enforcing Scene -> Track mapping AND guaranteeing Nap of a Star
 * never plays outside `universe_99`.
 */
export function resolveTrackForScene(scene: MusicSceneId): SoundtrackEntry {
  const trackId = SCENE_TO_TRACK_ID[scene];
  const entry = SOUNDTRACK_CONFIG[trackId];
  if (entry.exclusiveToScene && entry.exclusiveToScene !== scene) {
    throw new Error(`Track ${entry.id} is exclusive to ${entry.exclusiveToScene}`);
  }
  return entry;
}

export interface UnoMusicMetrics {
  turnCount: number;
  pendingDrawCount: number;
  maxHandCount: number;
  minHandCount: number;
  unoThreatActive: boolean;
  completed: boolean;
}

/**
 * Computes the escalating UNO No Mercy intensity stage strictly from public game metrics.
 * Never reads or predicts hidden birthday surprise metadata!
 */
export function computeUnoIntensityScene(
  metrics: UnoMusicMetrics,
  currentScene: MusicSceneId
): MusicSceneId {
  const rankMap: Record<string, number> = {
    uno_open: 0,
    uno_mid: 1,
    uno_chaos: 2,
    uno_final: 3,
  };
  const currentRank = rankMap[currentScene] ?? 0;

  let targetRank = 0;
  if (
    metrics.completed ||
    metrics.maxHandCount >= 19 ||
    metrics.minHandCount <= 1 ||
    metrics.unoThreatActive ||
    metrics.turnCount >= 18
  ) {
    targetRank = 3; // Good Boy Gone Bad — Final showdown
  } else if (
    metrics.pendingDrawCount >= 4 ||
    metrics.maxHandCount >= 13 ||
    metrics.minHandCount <= 3 ||
    metrics.turnCount >= 10
  ) {
    targetRank = 2; // Nothin' 'Bout Me — Escalating chaos
  } else if (
    metrics.turnCount >= 4 ||
    metrics.maxHandCount >= 9 ||
    metrics.pendingDrawCount >= 2
  ) {
    targetRank = 1; // Talk to You — Competitive mid-game
  }

  // Hysteresis: never de-escalate backwards during an active hand
  const finalRank = Math.max(currentRank, targetRank);
  return UNO_PROGRESSION_TRACKS[finalRank];
}
