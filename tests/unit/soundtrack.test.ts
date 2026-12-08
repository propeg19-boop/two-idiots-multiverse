import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeUnoIntensityScene,
  resolveTrackForScene,
  SCENE_TO_TRACK_ID,
  SOUNDTRACK_CONFIG,
  type MusicSceneId,
} from '../../shared/soundtrack';

describe('Dynamic Soundtrack Configuration & UNO Escalation', () => {
  it('maps every required scene to the exact TXT/YEONJUN song and points to existing audio files', () => {
    expect(SCENE_TO_TRACK_ID).toEqual({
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
    });

    const rootPublic = path.resolve(process.cwd(), 'public');
    for (const entry of Object.values(SOUNDTRACK_CONFIG)) {
      const diskPath = path.join(rootPublic, entry.filePath.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(entry.durationSec).toBeGreaterThan(30);
      expect(entry.entryTimestampSec).toBeGreaterThanOrEqual(0);
      expect(entry.entryTimestampSec).toBeLessThan(entry.loopEndSec);
      expect(entry.loopStartSec).toBeLessThan(entry.loopEndSec);
      expect(entry.loopEndSec).toBeLessThanOrEqual(entry.durationSec);
      expect(entry.recommendedGain).toBeGreaterThan(0.3);
      expect(entry.recommendedGain).toBeLessThan(1.5);
    }
  });

  it('reserves Nap of a Star exclusively for Universe 99', () => {
    const earlierScenes: MusicSceneId[] = [
      'opening',
      'lobby',
      'hub',
      'basketball',
      'doodle_play',
      'doodle_reveal',
      'uno_open',
      'uno_mid',
      'uno_chaos',
      'uno_final',
      'mug_awakening',
    ];
    for (const s of earlierScenes) {
      expect(resolveTrackForScene(s).id).not.toBe('nap_of_a_star');
    }
    expect(resolveTrackForScene('universe_99').id).toBe('nap_of_a_star');
  });

  it('escalates UNO soundtrack monotonically across GGUM -> Talk to You -> Nothin Bout Me -> Good Boy Gone Bad', () => {
    const s0 = computeUnoIntensityScene(
      {
        turnCount: 0,
        pendingDrawCount: 0,
        maxHandCount: 7,
        minHandCount: 7,
        unoThreatActive: false,
        completed: false,
      },
      'uno_open'
    );
    expect(s0).toBe('uno_open');

    const s1 = computeUnoIntensityScene(
      {
        turnCount: 5,
        pendingDrawCount: 0,
        maxHandCount: 9,
        minHandCount: 5,
        unoThreatActive: false,
        completed: false,
      },
      s0
    );
    expect(s1).toBe('uno_mid');

    const s2 = computeUnoIntensityScene(
      {
        turnCount: 8,
        pendingDrawCount: 6,
        maxHandCount: 14,
        minHandCount: 4,
        unoThreatActive: false,
        completed: false,
      },
      s1
    );
    expect(s2).toBe('uno_chaos');

    // Dropping pendingDrawCount later does NOT revert back down
    const noRevert = computeUnoIntensityScene(
      {
        turnCount: 9,
        pendingDrawCount: 0,
        maxHandCount: 8,
        minHandCount: 6,
        unoThreatActive: false,
        completed: false,
      },
      s2
    );
    expect(noRevert).toBe('uno_chaos');

    const s3 = computeUnoIntensityScene(
      {
        turnCount: 12,
        pendingDrawCount: 0,
        maxHandCount: 20,
        minHandCount: 2,
        unoThreatActive: false,
        completed: false,
      },
      s2
    );
    expect(s3).toBe('uno_final');
  });
});
