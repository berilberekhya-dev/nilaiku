import { Link } from 'react-router';
import { SpringRing } from '@/components/motion/SpringRing';
import { TiltCard } from '@/components/motion/TiltCard';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import type { ColorKey } from '@/lib/colors';
import type { CourseTree, GradingSettings } from '@/lib/grading';
import { courseStats } from '@/lib/stats';
import { TIER_COLOR } from '@/lib/tiers';

/** Horizontally scrollable course cards: a ring with the projected score in the course color. */
export function CourseStrip({
  courses,
  settings,
}: {
  courses: CourseTree[];
  settings: GradingSettings;
}) {
  return (
    <section aria-label={t.gpa.strip} className="grid gap-3">
      <h2 className="font-heading text-xl">{t.gpa.strip}</h2>
      <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-3 md:mx-0 md:px-0">
        {courses.map((c) => {
          const { summary, target } = courseStats(c, settings);
          return (
            <li key={c.id} className="shrink-0">
              <TiltCard>
                <Link
                  to={`/nilai/${c.semesterId}/${c.id}`}
                  className="sticker grid w-44 justify-items-center gap-2 rounded-card bg-card p-4 text-center transition-transform hover:-translate-y-0.5"
                >
                  <span className="text-3xl" aria-hidden>
                    {c.emoji}
                  </span>
                  <span className="line-clamp-1 font-heading text-lg">{c.name}</span>
                  <SpringRing
                    value={summary.status === 'empty' ? 0 : summary.projected}
                    color={c.color as ColorKey}
                    size={84}
                  >
                    <span className="font-heading text-2xl">
                      {summary.status === 'empty' ? '–' : summary.projectedLetter}
                    </span>
                  </SpringRing>
                  {target && (
                    <Chip color={TIER_COLOR[target.tier]}>
                      {target.letter} {t.summary.tierShort[target.tier]}
                    </Chip>
                  )}
                </Link>
              </TiltCard>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
