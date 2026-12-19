import { describe, expect, it, vi } from 'vitest';
import { PRESET_ITB } from '@/lib/grading';
import { createCelebrator } from '../celebrate';
import { ENCOURAGEMENTS, pickEncouragement } from '../encouragements';
import { isLowScore, sellyMood, sproutStage } from '../playful';
import { createSound } from '../sound';

describe('encouragements', () => {
  it('has at least 30 different, warm phrases and never a harsh word', () => {
    expect(ENCOURAGEMENTS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(ENCOURAGEMENTS).size).toBe(ENCOURAGEMENTS.length);
    for (const line of ENCOURAGEMENTS) {
      expect(line.trim()).not.toBe('');
      expect(line.toLowerCase()).not.toMatch(/gagal|buruk/);
    }
  });
  it('picks by the random number it is given', () => {
    expect(pickEncouragement(() => 0)).toBe(ENCOURAGEMENTS[0]);
    expect(pickEncouragement(() => 0.9999)).toBe(ENCOURAGEMENTS.at(-1));
  });
});

describe('sellyMood', () => {
  it('is cheerful by day and sleepy late at night', () => {
    expect(sellyMood({ hour: 12 })).toBe('senang');
    expect(sellyMood({ hour: 22 })).toBe('senang');
    expect(sellyMood({ hour: 23 })).toBe('ngantuk');
    expect(sellyMood({ hour: 2 })).toBe('ngantuk');
    expect(sellyMood({ hour: 4 })).toBe('senang');
  });
  it('lets what just happened win over the time of day', () => {
    expect(sellyMood({ hour: 23, event: 'target-reached' })).toBe('bangga');
    expect(sellyMood({ hour: 12, event: 'task-done' })).toBe('bangga');
    expect(sellyMood({ hour: 12, event: 'target-reachable' })).toBe('semangat');
    expect(sellyMood({ hour: 12, event: 'low-score' })).toBe('peluk');
  });
});

describe('sproutStage', () => {
  it('grows with the tasks finished this week and blooms at five', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(sproutStage)).toEqual([0, 1, 2, 3, 4, 5, 5]);
    expect(sproutStage(-2)).toBe(0);
  });
});

describe('isLowScore', () => {
  it('is a score under the C cut-off of the course scale', () => {
    expect(isLowScore(49.9, PRESET_ITB)).toBe(true);
    expect(isLowScore(0, PRESET_ITB)).toBe(true);
    expect(isLowScore(50, PRESET_ITB)).toBe(false);
    expect(isLowScore(100, PRESET_ITB)).toBe(false);
  });
  it('uses 50 when the scale has no C', () => {
    const scale = { ...PRESET_ITB, bands: PRESET_ITB.bands.filter((b) => b.letter !== 'C') };
    expect(isLowScore(49, scale)).toBe(true);
    expect(isLowScore(51, scale)).toBe(false);
  });
  it('follows a C cut-off she changed', () => {
    const scale = {
      ...PRESET_ITB,
      bands: PRESET_ITB.bands.map((b) => (b.letter === 'C' ? { ...b, min: 55 } : b)),
    };
    expect(isLowScore(54, scale)).toBe(true);
  });
});

describe('createCelebrator', () => {
  const memory = () => {
    const seen = new Set<string>();
    return { has: (k: string) => seen.has(k), add: (k: string) => void seen.add(k) };
  };
  it('celebrates each key once', () => {
    const fire = vi.fn();
    const celebrate = createCelebrator(memory(), fire, () => false);
    celebrate('item:1', 'mint');
    celebrate('item:1', 'mint');
    celebrate('item:2', 'sky');
    expect(fire.mock.calls).toEqual([['mint'], ['sky']]);
  });
  it('stays quiet under reduced motion and does not use up the key', () => {
    const fire = vi.fn();
    let reduced = true;
    const celebrate = createCelebrator(memory(), fire, () => reduced);
    celebrate('item:1', 'mint');
    expect(fire).not.toHaveBeenCalled();
    reduced = false;
    celebrate('item:1', 'mint');
    expect(fire).toHaveBeenCalledTimes(1);
  });
});

describe('createSound', () => {
  const fakeContext = () => {
    const oscillators: { type: string; frequency: { value: number }; started: boolean }[] = [];
    const ctx = {
      currentTime: 0,
      destination: {},
      createOscillator: () => {
        const o = {
          type: '',
          frequency: { value: 0 },
          started: false,
          connect: () => undefined,
          start: () => (o.started = true),
          stop: () => undefined,
        };
        oscillators.push(o);
        return o;
      },
      createGain: () => ({
        gain: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined },
        connect: () => undefined,
      }),
    };
    return { ctx: ctx as unknown as AudioContext, oscillators };
  };
  it('is silent while sound is off, and never even creates the audio context', () => {
    const factory = vi.fn();
    createSound(factory, () => false).play('pop');
    expect(factory).not.toHaveBeenCalled();
  });
  it('plays a short tone when sound is on, reusing one audio context', () => {
    const { ctx, oscillators } = fakeContext();
    const factory = vi.fn(() => ctx);
    const sound = createSound(factory, () => true);
    sound.play('pop');
    sound.play('chime');
    expect(factory).toHaveBeenCalledTimes(1);
    expect(oscillators.length).toBeGreaterThanOrEqual(2);
    expect(oscillators.every((o) => o.started)).toBe(true);
  });
});
