import { useUi } from '@/store/ui';

type Tone = 'pop' | 'chime';

// notes in Hz, played one after another
const TONES: Record<Tone, { notes: number[]; type: OscillatorType; seconds: number }> = {
  pop: { notes: [520], type: 'triangle', seconds: 0.09 },
  chime: { notes: [660, 880], type: 'sine', seconds: 0.22 },
};

/** Tiny Web Audio helper. Silent while sound is off, and the audio context is made on first use. */
export function createSound(makeContext: () => AudioContext, enabled: () => boolean) {
  let ctx: AudioContext | null = null;
  return {
    play(tone: Tone) {
      if (!enabled()) return;
      ctx ??= makeContext();
      const { notes, type, seconds } = TONES[tone];
      notes.forEach((hz, i) => {
        const start = ctx!.currentTime + i * seconds * 0.6;
        const osc = ctx!.createOscillator();
        const gain = ctx!.createGain();
        osc.type = type;
        osc.frequency.value = hz;
        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
        osc.connect(gain);
        gain.connect(ctx!.destination);
        osc.start(start);
        osc.stop(start + seconds);
      });
    },
  };
}

export const sound = createSound(
  () => new AudioContext(),
  () => useUi.getState().sound,
);
