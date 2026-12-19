import type { SemesterTree } from '@/lib/grading';

/** The latest semester that still has a running course, else simply the latest one. */
export function pickActiveSemester(semesters: SemesterTree[]): SemesterTree | null {
  const running = semesters.filter((s) => s.courses.some((c) => c.status === 'berjalan'));
  return (running.length ? running : semesters).at(-1) ?? null;
}
