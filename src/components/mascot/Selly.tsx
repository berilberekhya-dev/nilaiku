import type { SellyMood } from '@/lib/playful';
import { cx } from '@/lib/cx';

const MOTION: Record<SellyMood, string> = {
  senang: 'selly-bob',
  semangat: 'selly-bounce',
  bangga: 'selly-spin',
  peluk: 'selly-wobble',
  ngantuk: '',
};

const INK = 'var(--color-ink)';

/**
 * Selly the cell: a mint blob with a heart for a nucleus. The mood changes her face and how she
 * moves (bob, bounce, spin, wobble, still). `look` shifts her eyes, for following the cursor.
 */
export function Selly({
  size = 96,
  mood = 'senang',
  look = { x: 0, y: 0 },
  className,
}: {
  size?: number;
  mood?: SellyMood;
  look?: { x: number; y: number };
  className?: string;
}) {
  const happyEyes = mood === 'peluk' || mood === 'bangga';
  const sleepy = mood === 'ngantuk';
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label="Selly"
      className={cx(MOTION[mood], className)}
    >
      <path
        d="M50 8c22 0 40 14 40 36 0 24-17 48-40 48S10 68 10 44C10 22 28 8 50 8z"
        fill="var(--color-mint)"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <ellipse cx="28" cy="55" rx="6" ry="4" fill="var(--color-bubblegum)" />
      <ellipse cx="72" cy="55" rx="6" ry="4" fill="var(--color-bubblegum)" />

      {happyEyes ? (
        <g fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round">
          <path d="M31 44q6-8 12 0" />
          <path d="M57 44q6-8 12 0" />
        </g>
      ) : (
        <g transform={`translate(${look.x} ${look.y})`}>
          <g className={sleepy ? '' : 'selly-blink'}>
            <ellipse cx="37" cy="42" rx="4.5" ry={sleepy ? 2 : 4.5} fill={INK} />
            <ellipse cx="63" cy="42" rx="4.5" ry={sleepy ? 2 : 4.5} fill={INK} />
          </g>
          {!sleepy && (
            <>
              <circle cx="38.5" cy="40.5" r="1.4" fill="#fff" />
              <circle cx="64.5" cy="40.5" r="1.4" fill="#fff" />
            </>
          )}
        </g>
      )}

      {sleepy ? (
        <ellipse cx="50" cy="58" rx="4" ry="5" fill={INK} /> // a yawn
      ) : (
        <path
          d={mood === 'peluk' ? 'M42 56c4 3 12 3 16 0' : 'M43 55c3 5 11 5 14 0'}
          fill="none"
          stroke={INK}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}

      {/* the nucleus, a little heart */}
      <path
        d="M50 82c-8-5-12-9-12-13 0-3 2-5 5-5 3 0 5 2 7 4 2-2 4-4 7-4 3 0 5 2 5 5 0 4-4 8-12 13z"
        fill="var(--color-bubblegum)"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {mood === 'semangat' && (
        <g fill="var(--color-sunshine)" stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M14 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
          <path d="M86 12l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" />
        </g>
      )}
      {sleepy && (
        // drawn as lines, not text: letters inside the button would count as its visible label
        <g
          aria-hidden="true"
          fill="none"
          stroke="var(--fg)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M75 17h8l-8 9h8" />
          <path d="M85 6h6l-6 6h6" />
        </g>
      )}
    </svg>
  );
}
